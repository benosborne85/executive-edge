"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type {
  AppSettings,
  CoachingAssessment,
  CoachingFeedback,
  ComparisonFeedback,
  DimensionId,
  Rating,
  ResponseAttempt,
  Scenario,
  TrainingSession,
  UserProfile,
} from "@/domain/types";
import { SCENARIO_BY_ID } from "@/content/scenarios";
import { TECHNIQUE_BY_ID } from "@/content/techniques";
import { pillarName } from "@/content/pillars";
import { RUBRIC_VERSION } from "@/content/rubric";
import { focusDimensionOf } from "@/domain/progress";
import { attemptsFor, assessmentsFor, getSession, newId, putAiUsage, putAssessment, putAttempt, putObservation, putSession } from "@/lib/db";
import { loadProfile, loadSettings, saveDraft, saveSettings } from "@/lib/prefs";
import { requestCoaching } from "@/lib/coachClient";
import { selfComparison, selfFeedback } from "@/lib/selfAssess";
import type { CoachResponse } from "@/ai/contracts";
import { ResponseInput, type SubmittedResponse } from "./ResponseInput";
import { ComparisonView, FeedbackView, SelfAssessForm } from "./Feedback";
import { Button, ButtonLink, Card, Eyebrow, Notice, Tag } from "./ui";

type Step = "intro" | "attempt1" | "coaching1" | "attempt2" | "comparison" | "transfer" | "complete";
const STEP_ORDER: Step[] = ["intro", "attempt1", "coaching1", "attempt2", "comparison", "transfer", "complete"];
const STEP_LABEL: Record<Step, string> = {
  intro: "Technique",
  attempt1: "First attempt",
  coaching1: "Coaching",
  attempt2: "Second attempt",
  comparison: "Comparison",
  transfer: "Apply it",
  complete: "Done",
};

interface Props {
  scenarioId?: string;
  sessionId?: string;
  reason?: string;
}

interface ErrorState {
  message: string;
  retryable: boolean;
}

function now() {
  return new Date().toISOString();
}

export function TrainingFlow({ scenarioId, sessionId, reason }: Props) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<TrainingSession | null>(null);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [attempts, setAttempts] = useState<{ 1?: ResponseAttempt; 2?: ResponseAttempt }>({});
  const [assessments, setAssessments] = useState<{ 1?: CoachingAssessment; 2?: CoachingAssessment }>({});
  const [step, setStep] = useState<Step>("intro");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showExample, setShowExample] = useState(false);
  const [disclosureChecked, setDisclosureChecked] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Load or create the session.
  useEffect(() => {
    (async () => {
      const s = loadSettings();
      const p = loadProfile();
      setSettings(s);
      setProfile(p);
      try {
        if (sessionId) {
          const existing = await getSession(sessionId);
          if (!existing || !SCENARIO_BY_ID[existing.scenarioId]) {
            setLoadError("That session could not be found.");
            return;
          }
          const [as, cs] = await Promise.all([attemptsFor(existing.id), assessmentsFor(existing.id)]);
          setSession(existing);
          setScenario(SCENARIO_BY_ID[existing.scenarioId]);
          setAttempts({ 1: as.find((a) => a.attemptNumber === 1), 2: as.find((a) => a.attemptNumber === 2) });
          setAssessments({ 1: cs.find((a) => a.attemptNumber === 1), 2: cs.find((a) => a.attemptNumber === 2) });
          setStep(existing.stage);
          return;
        }
        const sc = scenarioId ? SCENARIO_BY_ID[scenarioId] : undefined;
        if (!sc) {
          setLoadError("That scenario could not be found.");
          return;
        }
        setScenario(sc);
        setSession({
          id: newId("ses"),
          scenarioId: sc.id,
          pillar: sc.pillar,
          techniqueId: sc.techniqueId,
          difficulty: sc.difficulty,
          mode: s.coachingMode,
          selectionReason: reason ?? "Chosen manually.",
          stage: "intro",
          startedAt: now(),
          completedAt: null,
          workplaceChallenge: null,
          focusDimension: null,
        });
      } catch {
        setLoadError("Local storage is unavailable, so this session cannot be saved. Check your browser's privacy settings.");
      }
    })();
  }, [scenarioId, sessionId, reason]);

  // Move focus to the step heading for screen reader and keyboard users.
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  if (loadError) {
    return (
      <div className="space-y-4">
        <Notice tone="error" role="alert">
          {loadError}
        </Notice>
        <ButtonLink href="/" variant="secondary">
          Back to Today
        </ButtonLink>
      </div>
    );
  }
  if (!session || !scenario || !settings || !profile) return <p className="text-muted">Preparing your session…</p>;

  const technique = TECHNIQUE_BY_ID[scenario.techniqueId];
  const responseSeconds = Math.round(scenario.responseSeconds * settings.timeMultiplier);
  const needsDisclosure = session.mode === "ai" && !settings.aiDisclosureAccepted;

  async function persist(next: TrainingSession) {
    setSession(next);
    await putSession(next);
  }

  async function advance(stage: Step, patch: Partial<TrainingSession> = {}) {
    await persist({ ...session!, ...patch, stage });
    setStep(stage);
    setError(null);
    window.scrollTo({ top: 0 });
  }

  async function begin() {
    if (needsDisclosure) {
      const s = { ...settings!, aiDisclosureAccepted: true };
      saveSettings(s);
      setSettings(s);
    }
    await advance("attempt1");
  }

  async function storeAssessment(attemptNumber: 1 | 2, attempt: ResponseAttempt, feedback: CoachingFeedback | ComparisonFeedback, source: "ai" | "self", meta?: Extract<CoachResponse, { ok: true }>["meta"]) {
    const a: CoachingAssessment = {
      id: newId("asm"),
      sessionId: session!.id,
      attemptId: attempt.id,
      attemptNumber,
      source,
      scenarioId: scenario!.id,
      rubricVersion: meta?.rubricVersion ?? RUBRIC_VERSION,
      promptVersion: meta?.promptVersion ?? null,
      difficulty: scenario!.difficulty,
      model: meta?.model ?? null,
      provider: meta?.provider ?? null,
      feedback,
      rubric: feedback.rubric_assessments,
      createdAt: now(),
    };
    await putAssessment(a);
    if (meta && !meta.cached) {
      await putAiUsage({
        id: newId("use"),
        sessionId: session!.id,
        kind: attemptNumber === 1 ? "evaluate" : "compare",
        model: meta.model,
        provider: meta.provider,
        inputTokens: meta.inputTokens,
        outputTokens: meta.outputTokens,
        estimatedCostUsd: meta.estimatedCostUsd,
        ok: true,
        createdAt: now(),
      });
    }
    setAssessments((x) => ({ ...x, [attemptNumber]: a }));
    return a;
  }

  async function saveAttempt(n: 1 | 2, r: SubmittedResponse) {
    const attempt: ResponseAttempt = {
      id: attempts[n]?.id ?? newId("att"),
      sessionId: session!.id,
      attemptNumber: n,
      text: r.text,
      inputMethod: r.inputMethod,
      durationSeconds: r.durationSeconds,
      createdAt: now(),
    };
    await putAttempt(attempt);
    await persist({ ...session!, stage: n === 1 ? "attempt1" : "attempt2" });
    saveDraft(`${session!.id}-${n}`, "");
    setAttempts((x) => ({ ...x, [n]: attempt }));
    return attempt;
  }

  async function getAiFeedback(n: 1 | 2, attempt: ResponseAttempt) {
    setBusy(true);
    setError(null);
    try {
      const res =
        n === 1
          ? await requestCoaching({ kind: "evaluate", requestId: attempt.id, scenarioId: scenario!.id, attempt: attempt.text, inputMethod: attempt.inputMethod }, settings!.accessToken)
          : await requestCoaching(
              {
                kind: "compare",
                requestId: attempt.id,
                scenarioId: scenario!.id,
                firstAttempt: attempts[1]?.text ?? "",
                secondAttempt: attempt.text,
                retryInstruction: assessments[1]?.feedback?.retry_instruction ?? "",
                inputMethod: attempt.inputMethod,
              },
              settings!.accessToken,
            );
      if (!res.ok) {
        setError({ message: res.message, retryable: res.retryable });
        return;
      }
      await storeAssessment(n, attempt, res.feedback, "ai", res.meta);
      await advance(n === 1 ? "coaching1" : "comparison");
    } finally {
      setBusy(false);
    }
  }

  async function onSubmitAttempt(n: 1 | 2, r: SubmittedResponse) {
    setBusy(true);
    let attempt: ResponseAttempt;
    try {
      attempt = await saveAttempt(n, r);
    } catch {
      setBusy(false);
      setError({ message: "Your answer could not be saved locally. Copy it somewhere safe before leaving this page.", retryable: false });
      return;
    }
    setBusy(false);
    if (session!.mode === "ai") await getAiFeedback(n, attempt);
  }

  async function switchToSelf() {
    await persist({ ...session!, mode: "self" });
    setError(null);
  }

  async function onSelfRated(n: 1 | 2, ratings: { dimension: DimensionId; rating: Rating }[]) {
    const attempt = attempts[n]!;
    const feedback =
      n === 1
        ? selfFeedback(scenario!, ratings)
        : selfComparison(
            scenario!,
            (assessments[1]?.rubric ?? []).map((r) => ({ dimension: r.dimension, rating: r.rating })),
            ratings,
            assessments[1]?.feedback?.retry_instruction ?? "",
          );
    await storeAssessment(n, attempt, feedback, "self");
    await advance(n === 1 ? "coaching1" : "comparison");
  }

  async function complete() {
    const final = assessments[2] ?? assessments[1];
    const focus = focusDimensionOf(final);
    const comparison = assessments[2]?.feedback as ComparisonFeedback | undefined;
    if (focus && comparison) {
      await putObservation({
        id: newId("obs"),
        sessionId: session!.id,
        pillar: scenario!.pillar,
        dimension: focus,
        note: comparison.remaining_development_area,
        createdAt: now(),
      });
    }
    await advance("complete", { completedAt: now(), focusDimension: focus, workplaceChallenge: comparison?.workplace_challenge ?? null });
  }

  const stepIndex = STEP_ORDER.indexOf(step);
  const feedbackSource = (a?: CoachingAssessment) => (a?.source === "self" ? "self" : a?.provider === "mock" ? "mock" : "ai");

  /** Saved answer that still needs feedback (after an error or a reload). */
  function PendingFeedback({ n }: { n: 1 | 2 }) {
    const attempt = attempts[n]!;
    return (
      <div className="space-y-4">
        <Card>
          <Eyebrow>Your saved answer</Eyebrow>
          <p className="mt-2 whitespace-pre-wrap text-[15px]">{attempt.text}</p>
        </Card>
        {session!.mode === "ai" ? (
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => getAiFeedback(n, attempt)} disabled={busy}>
              {busy ? "Getting feedback…" : "Get feedback"}
            </Button>
            <Button variant="secondary" onClick={switchToSelf} disabled={busy}>
              Use self-assessment instead
            </Button>
          </div>
        ) : (
          <>
            {n === 1 && (
              <Card>
                <Eyebrow>Model answer, for comparison</Eyebrow>
                <p className="mt-2 text-[15px] italic leading-relaxed">{scenario!.exampleResponse}</p>
                <ul className="mt-3 list-disc pl-5 text-sm text-muted">
                  {scenario!.evaluationCriteria.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </Card>
            )}
            <SelfAssessForm scenario={scenario!} submitLabel={n === 1 ? "See guidance" : "Compare attempts"} onDone={(r) => onSelfRated(n, r)} />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="text-sm text-muted hover:text-ink">
          ← Exit
        </Link>
        <ol className="flex gap-1" aria-label="Session progress">
          {STEP_ORDER.slice(0, -1).map((s, i) => (
            <li key={s} aria-current={s === step ? "step" : undefined} className={`h-1.5 w-6 rounded-full ${i <= stepIndex ? "bg-accent" : "bg-surface-2"}`}>
              <span className="sr-only">
                {STEP_LABEL[s]}
                {i < stepIndex ? " (done)" : ""}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Tag tone="accent">{pillarName(scenario.pillar)}</Tag>
        <Tag>{scenario.difficulty}</Tag>
        {session.mode === "self" && <Tag tone="gold">Self-assessment</Tag>}
      </div>

      {error && (
        <Notice tone="error" role="alert">
          <p>{error.message}</p>
          {session.mode === "ai" && (
            <p className="mt-1 text-muted">{error.retryable ? "You can try again, or continue with self-assessment." : "You can continue with self-assessment at no cost."}</p>
          )}
        </Notice>
      )}

      {step === "intro" && (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="font-serif text-3xl leading-tight outline-none">
            {technique?.name}
          </h1>
          <Card className="space-y-3">
            <p className="text-[15px] leading-relaxed">{technique?.explanation}</p>
            <details className="text-sm">
              <summary className="cursor-pointer text-accent">Example and common mistakes</summary>
              <blockquote className="mt-2 border-l-2 border-gold pl-3 italic">{technique?.example}</blockquote>
              <ul className="mt-2 list-disc pl-5 text-muted">
                {technique?.commonMistakes.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </details>
          </Card>
          <ScenarioCard scenario={scenario} />
          {needsDisclosure && (
            <Notice>
              <label className="flex gap-3">
                <input type="checkbox" checked={disclosureChecked} onChange={(e) => setDisclosureChecked(e.target.checked)} className="mt-1" />
                <span>
                  For AI coaching, your written or transcribed answers and this scenario are sent to the configured AI provider for evaluation. Audio is never sent. Avoid confidential or identifiable details. You can switch to self-assessment in Settings.
                </span>
              </label>
            </Notice>
          )}
          <Button onClick={begin} disabled={needsDisclosure && !disclosureChecked} className="w-full sm:w-auto">
            I&rsquo;m ready
          </Button>
        </>
      )}

      {(step === "attempt1" || step === "attempt2") && (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="font-serif text-2xl outline-none">
            {step === "attempt1" ? "Your first attempt" : "Your second attempt"}
          </h1>
          {step === "attempt2" && assessments[1]?.feedback && (
            <div className="rounded-xl border border-accent/30 bg-accent-soft p-4">
              <Eyebrow className="text-accent">Apply this</Eyebrow>
              <p className="mt-1 text-[15px] font-medium">{assessments[1].feedback.retry_instruction}</p>
            </div>
          )}
          <ScenarioCard scenario={scenario} compact />
          {attempts[step === "attempt1" ? 1 : 2] && !assessments[step === "attempt1" ? 1 : 2] ? (
            <PendingFeedback n={step === "attempt1" ? 1 : 2} />
          ) : (
            <ResponseInput
              key={step}
              draftKey={`${session.id}-${step === "attempt1" ? 1 : 2}`}
              targetSeconds={responseSeconds}
              timerEnabled={settings.timerEnabled}
              speechEnabled={settings.speechRecognitionEnabled && settings.speechDisclosureAccepted}
              preferVoice={profile.preferredFormat === "voice"}
              busy={busy}
              submitLabel={session.mode === "ai" ? "Submit for coaching" : "Submit and rate myself"}
              onSubmit={(r) => onSubmitAttempt(step === "attempt1" ? 1 : 2, r)}
            />
          )}
        </>
      )}

      {step === "coaching1" && assessments[1]?.feedback && (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="font-serif text-2xl outline-none">
            Coaching
          </h1>
          <FeedbackView feedback={assessments[1].feedback} source={feedbackSource(assessments[1])} />
          <Card>
            <Button variant="ghost" className="-ml-3" aria-expanded={showExample} onClick={() => setShowExample((v) => !v)}>
              {showExample ? "Hide" : "See"} a model answer
            </Button>
            {showExample && <p className="mt-2 text-[15px] italic leading-relaxed">{scenario.exampleResponse}</p>}
          </Card>
          <Button onClick={() => advance("attempt2")} className="w-full sm:w-auto">
            Try again with this feedback
          </Button>
        </>
      )}

      {step === "comparison" && assessments[2]?.feedback && (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="font-serif text-2xl outline-none">
            What changed
          </h1>
          <ComparisonView
            comparison={assessments[2].feedback as ComparisonFeedback}
            firstRubric={assessments[1]?.rubric ?? []}
            firstText={attempts[1]?.text ?? ""}
            secondText={attempts[2]?.text ?? ""}
          />
          {scenario.followUp && (
            <Notice>
              <span className="font-medium">Think about the follow-up: </span>&ldquo;{scenario.followUp}&rdquo;
            </Notice>
          )}
          <Button onClick={() => advance("transfer")} className="w-full sm:w-auto">
            Take it to work
          </Button>
        </>
      )}

      {step === "transfer" && (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="font-serif text-2xl outline-none">
            Apply it this week
          </h1>
          <Card className="border-gold/40">
            <Eyebrow className="text-gold">Workplace challenge</Eyebrow>
            <p className="mt-2 text-lg leading-relaxed">
              {(assessments[2]?.feedback as ComparisonFeedback | undefined)?.workplace_challenge ?? `Use ${technique?.name} once in a real conversation this week.`}
            </p>
            <p className="mt-3 text-sm text-muted">Afterwards, log how it went under Practise → Workplace reflection.</p>
          </Card>
          <Button onClick={complete} className="w-full sm:w-auto">
            I&rsquo;ll try this
          </Button>
        </>
      )}

      {step === "complete" && (
        <>
          <h1 ref={headingRef} tabIndex={-1} className="font-serif text-3xl outline-none">
            Session complete
          </h1>
          <Card>
            <p className="text-[15px]">
              Two attempts, focused feedback and a challenge to take to work. That&rsquo;s a complete deliberate practice session.
            </p>
            {session.workplaceChallenge && <p className="mt-3 text-sm text-muted">Your challenge: {session.workplaceChallenge}</p>}
          </Card>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/">Back to Today</ButtonLink>
            <ButtonLink href="/progress" variant="secondary">
              See progress
            </ButtonLink>
          </div>
        </>
      )}
    </div>
  );
}

function ScenarioCard({ scenario, compact }: { scenario: Scenario; compact?: boolean }) {
  return (
    <Card aria-label="Scenario">
      <Eyebrow>
        {scenario.stakeholderRole} · {scenario.title}
      </Eyebrow>
      {!compact && <p className="mt-2 text-[15px] text-muted">{scenario.context}</p>}
      {!compact && <p className="mt-2 text-sm text-muted">Their objective: {scenario.stakeholderObjective}</p>}
      <p className="mt-3 font-serif text-xl leading-snug">&ldquo;{scenario.challenge}&rdquo;</p>
      {compact && (
        <details className="mt-2 text-sm text-muted">
          <summary className="cursor-pointer">Context</summary>
          <p className="mt-1">{scenario.context}</p>
        </details>
      )}
    </Card>
  );
}
