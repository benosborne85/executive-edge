"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useTrainingData } from "@/lib/useTrainingData";
import { selectTodaySession, pillarStats } from "@/domain/selection";
import { activePathProgress } from "@/domain/paths";
import { recurringThemes, weeklyCompletedSessions } from "@/domain/progress";
import { pillarName } from "@/content/pillars";
import { TECHNIQUE_BY_ID } from "@/content/techniques";
import { SCENARIO_BY_ID } from "@/content/scenarios";
import { dimensionName } from "@/content/rubric";
import { ButtonLink, Card, Eyebrow, Notice, PageHeader, Tag } from "@/components/ui";

function trainHref(scenarioId: string, reason: string, bucket: string) {
  const q = new URLSearchParams({ scenario: scenarioId, reason, bucket });
  return `/train?${q.toString()}`;
}

export default function TodayPage() {
  const data = useTrainingData();
  const { profile, sessions, assessments, loading } = data;

  const selection = useMemo(() => (loading ? null : selectTodaySession(profile, { sessions, assessments })), [loading, profile, sessions, assessments]);
  const inProgress = useMemo(
    () =>
      sessions
        .filter((s) => !s.completedAt && s.stage !== "intro" && Date.now() - new Date(s.startedAt).getTime() < 3 * 86_400_000)
        .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0],
    [sessions],
  );
  const path = useMemo(() => activePathProgress(profile.activePathId, sessions), [profile.activePathId, sessions]);
  const recent = useMemo(() => sessions.filter((s) => s.completedAt).sort((a, b) => (a.completedAt! < b.completedAt! ? 1 : -1)).slice(0, 3), [sessions]);
  const thisWeek = useMemo(() => weeklyCompletedSessions(sessions).at(-1)?.completed ?? 0, [sessions]);
  const themes = useMemo(() => recurringThemes(sessions), [sessions]);
  const priorityPillar = useMemo(() => {
    const stats = Object.values(pillarStats({ sessions, assessments })).filter((s) => s.observations >= 2 && s.recentMean !== null);
    stats.sort((a, b) => a.recentMean! - b.recentMean!);
    return stats[0] ?? null;
  }, [sessions, assessments]);

  if (loading || !selection) {
    return <p className="text-muted" aria-live="polite">Loading your training…</p>;
  }

  const { scenario, reason, bucket } = selection;
  const technique = TECHNIQUE_BY_ID[scenario.techniqueId];
  const minutes = Math.max(5, Math.min(profile.sessionMinutes, 7));

  return (
    <div className="space-y-5">
      <PageHeader title="Today" subtitle={thisWeek ? `${thisWeek} session${thisWeek === 1 ? "" : "s"} completed this week.` : "Five focused minutes. One technique, two attempts."} />

      {data.error && <Notice tone="warn">{data.error}</Notice>}

      {!profile.diagnostic && !path && (
        <Card className="border-gold/40" aria-labelledby="find-focus">
          <Eyebrow>Start here</Eyebrow>
          <h2 id="find-focus" className="mt-1 font-serif text-xl">
            Find your focus
          </h2>
          <p className="mt-1 text-sm text-muted">16 quick questions about how you communicate today. We&rsquo;ll pick your focus areas and a learning path to match.</p>
          <ButtonLink href="/diagnostic" variant="secondary" className="mt-3">
            Take the questionnaire
          </ButtonLink>
          <p className="mt-2 text-xs text-muted">Or skip it and start today&rsquo;s session below.</p>
        </Card>
      )}

      {profile.diagnostic && !profile.onboardedAt && (
        <Notice>
          <span>Tailor your scenarios to your role. </span>
          <Link className="font-medium text-accent underline underline-offset-2" href="/onboarding">
            Set up your context
          </Link>
          <span className="text-muted"> (optional)</span>
        </Notice>
      )}

      {path && (
        <Card aria-labelledby="path-progress">
          <div className="flex items-center justify-between gap-3">
            <Eyebrow>Your learning path</Eyebrow>
            <Link href="/practise" className="text-sm text-accent underline underline-offset-2">
              View path
            </Link>
          </div>
          <h2 id="path-progress" className="mt-1 font-serif text-xl">
            {path.path.title}
          </h2>
          {path.done ? (
            <p className="text-sm text-muted">Path complete. Today&rsquo;s session now follows your adaptive mix. Choose another path in Practise whenever you like.</p>
          ) : (
            <p className="text-sm text-muted">
              Module {path.current!.index + 1} of {path.modules.length}: {path.current!.module.title} · {path.completed} of {path.total} sessions done
            </p>
          )}
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className="h-full bg-accent" style={{ width: `${(path.completed / path.total) * 100}%` }} />
          </div>
        </Card>
      )}

      {inProgress && SCENARIO_BY_ID[inProgress.scenarioId] && (
        <Card aria-label="Unfinished session">
          <Eyebrow>Unfinished session</Eyebrow>
          <p className="mt-1 font-medium">{SCENARIO_BY_ID[inProgress.scenarioId].title}</p>
          <p className="text-sm text-muted">Your answers are saved. Pick up where you left off.</p>
          <ButtonLink href={`/train?session=${encodeURIComponent(inProgress.id)}`} variant="secondary" className="mt-3">
            Resume session
          </ButtonLink>
        </Card>
      )}

      <Card className="border-accent/30" aria-labelledby="today-title">
        <div className="flex flex-wrap items-center gap-2">
          <Tag tone="accent">{pillarName(scenario.pillar)}</Tag>
          <Tag>{scenario.difficulty}</Tag>
          <Tag>about {minutes} min</Tag>
        </div>
        <h2 id="today-title" className="mt-4 font-serif text-2xl leading-snug">
          {scenario.title}
        </h2>
        <p className="mt-1 text-muted">
          Stakeholder: {scenario.stakeholderRole}. Technique: <span className="text-ink">{technique?.name}</span>
        </p>
        <p className="mt-3 text-sm text-muted">{reason}</p>
        <ButtonLink href={trainHref(scenario.id, reason, bucket)} className="mt-5 w-full sm:w-auto">
          Start today&rsquo;s session
        </ButtonLink>
      </Card>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card>
          <Eyebrow>Priority development area</Eyebrow>
          {priorityPillar ? (
            <>
              <p className="mt-2 font-medium">{pillarName(priorityPillar.pillar)}</p>
              <p className="text-sm text-muted">Lowest recent average across your last {priorityPillar.observations} sessions in this area.</p>
            </>
          ) : profile.priorities.length ? (
            <>
              <p className="mt-2 font-medium">{profile.priorities.map(pillarName).join(", ")}</p>
              <p className="text-sm text-muted">{profile.diagnostic ? "From your questionnaire." : "Your chosen priorities."} Ratings will refine this after a few sessions.</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">This appears after a few sessions, once there is enough evidence.</p>
          )}
          {themes[0] && (
            <p className="mt-3 text-sm">
              Recurring theme: <span className="font-medium">{dimensionName(themes[0].dimension)}</span>{" "}
              <span className="text-muted">
                ({themes[0].count} of your last {themes[0].of} sessions)
              </span>
            </p>
          )}
        </Card>

        <Card>
          <Eyebrow>Recent activity</Eyebrow>
          {recent.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No completed sessions yet.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {recent.map((s) => (
                <li key={s.id} className="text-sm">
                  <span className="font-medium">{SCENARIO_BY_ID[s.scenarioId]?.title ?? s.scenarioId}</span>
                  <span className="block text-muted">
                    {pillarName(s.pillar)} · {new Date(s.completedAt!).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
