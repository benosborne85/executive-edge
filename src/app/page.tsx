"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useTrainingData } from "@/lib/useTrainingData";
import { selectDailySession, pillarStats } from "@/domain/selection";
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

  const selection = useMemo(() => (loading ? null : selectDailySession(profile, { sessions, assessments })), [loading, profile, sessions, assessments]);
  const inProgress = useMemo(
    () =>
      sessions
        .filter((s) => !s.completedAt && s.stage !== "intro" && Date.now() - new Date(s.startedAt).getTime() < 3 * 86_400_000)
        .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0],
    [sessions],
  );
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

      {!profile.onboardedAt && (
        <Notice>
          <span>Tailor your scenarios in about two minutes. </span>
          <Link className="font-medium text-accent underline underline-offset-2" href="/onboarding">
            Set up your context
          </Link>
          <span className="text-muted"> (optional, you can start straight away)</span>
        </Notice>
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
              <p className="text-sm text-muted">Your chosen priorities. Ratings will refine this after a few sessions.</p>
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
