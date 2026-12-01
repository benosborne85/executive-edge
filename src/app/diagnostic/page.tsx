"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DIAGNOSTIC_QUESTIONS, DIAGNOSTIC_VERSION, FREQUENCY_OPTIONS } from "@/content/diagnostic";
import { LEARNING_PATHS, type LearningPath } from "@/content/paths";
import { pillarName, PILLAR_BY_ID } from "@/content/pillars";
import { isComplete, recommendPath, scoreDiagnostic, type Answers } from "@/domain/diagnostic";
import { loadProfile, saveProfile } from "@/lib/prefs";
import { Button, Card, Eyebrow, Notice, PageHeader, Tag, cx } from "@/components/ui";

const BAND_LABEL = { focus: "Focus area", developing: "Developing", strength: "Relative strength" } as const;

export default function DiagnosticPage() {
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>({});
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    const p = loadProfile();
    if (p.diagnostic?.answers) {
      setAnswers(p.diagnostic.answers);
      setShowResults(true);
    }
  }, []);

  const answered = DIAGNOSTIC_QUESTIONS.filter((q) => Number.isInteger(answers[q.id])).length;
  const results = useMemo(() => (isComplete(answers) ? scoreDiagnostic(answers) : null), [answers]);
  const recommended = useMemo(() => (results ? recommendPath(results) : null), [results]);

  function choosePath(path: LearningPath) {
    const p = loadProfile();
    saveProfile({
      ...p,
      diagnostic: { version: DIAGNOSTIC_VERSION, completedAt: new Date().toISOString(), answers },
      priorities: results!.filter((r) => r.band === "focus").map((r) => r.pillar),
      activePathId: path.id,
    });
    router.push("/");
  }

  if (showResults && results && recommended) {
    return (
      <div className="space-y-5">
        <PageHeader title="Your starting focus" subtitle="Based on how often you report each behaviour. It's a starting point that your practice sessions will refine, not a score." />
        <Card>
          <ul className="divide-y divide-line">
            {results.map((r) => (
              <li key={r.pillar} className="flex items-center justify-between gap-3 py-3">
                <span>
                  <span className="block text-sm font-medium">{pillarName(r.pillar)}</span>
                  <span className="block text-xs text-muted">{PILLAR_BY_ID[r.pillar].summary}</span>
                </span>
                <Tag tone={r.band === "focus" ? "accent" : r.band === "strength" ? "gold" : "neutral"}>{BAND_LABEL[r.band]}</Tag>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="border-accent/30" aria-labelledby="rec-path">
          <Eyebrow>Recommended learning path</Eyebrow>
          <h2 id="rec-path" className="mt-1 font-serif text-2xl">
            {recommended.title}
          </h2>
          <p className="mt-1 text-muted">{recommended.summary}</p>
          <ol className="mt-3 space-y-1 text-sm">
            {recommended.modules.map((m, i) => (
              <li key={m.id}>
                <span className="font-medium">
                  Module {i + 1}: {m.title}
                </span>{" "}
                <span className="text-muted">· {m.scenarioIds.length} sessions</span>
              </li>
            ))}
          </ol>
          <Button className="mt-4 w-full sm:w-auto" onClick={() => choosePath(recommended)}>
            Start this path
          </Button>
        </Card>

        <details className="text-sm">
          <summary className="cursor-pointer text-accent">Choose a different path</summary>
          <div className="mt-3 space-y-2">
            {LEARNING_PATHS.filter((p) => p.id !== recommended.id).map((p) => (
              <button key={p.id} type="button" onClick={() => choosePath(p)} className="block w-full rounded-xl border border-line bg-surface p-3 text-left hover:border-accent/50">
                <span className="block font-medium">{p.title}</span>
                <span className="block text-muted">{p.summary}</span>
              </button>
            ))}
          </div>
        </details>

        <button type="button" className="text-sm text-muted underline underline-offset-2" onClick={() => setShowResults(false)}>
          Change my answers
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Find your focus" subtitle="16 quick questions, about three minutes. Answer for how you usually behave at work, not how you'd like to." />
      <p className="text-sm text-muted" aria-live="polite">
        {answered} of {DIAGNOSTIC_QUESTIONS.length} answered
      </p>
      <ol className="space-y-4">
        {DIAGNOSTIC_QUESTIONS.map((q, i) => (
          <li key={q.id}>
            <Card className="p-4">
              <fieldset>
                <legend className="text-[15px] font-medium leading-snug">
                  <span className="mr-1 text-muted">{i + 1}.</span> {q.text}
                </legend>
                <div className="mt-3 grid grid-cols-5 gap-1.5">
                  {FREQUENCY_OPTIONS.map((label, value) => {
                    const selected = answers[q.id] === value;
                    return (
                      <label
                        key={label}
                        className={cx(
                          "flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-1 py-2 text-center text-xs leading-tight",
                          selected ? "border-accent bg-accent-soft text-accent" : "border-line text-muted",
                        )}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          value={value}
                          checked={selected}
                          onChange={() => setAnswers((a) => ({ ...a, [q.id]: value }))}
                          className="sr-only"
                        />
                        {label}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </Card>
          </li>
        ))}
      </ol>
      {!results && <Notice>Answer every question to see your results.</Notice>}
      <Button disabled={!results} onClick={() => setShowResults(true)} className="w-full sm:w-auto">
        See my results
      </Button>
    </div>
  );
}
