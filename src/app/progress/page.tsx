"use client";

import { useMemo, useState } from "react";
import { useTrainingData } from "@/lib/useTrainingData";
import { pillarStats } from "@/domain/selection";
import { dimensionTrends, recurringThemes, secondAttemptRate, techniquesPractised, weeklyCompletedSessions, withinSessionChange, MIN_TREND_OBSERVATIONS } from "@/domain/progress";
import { PILLARS } from "@/content/pillars";
import { DIMENSION_BY_ID, RUBRIC_VERSION, dimensionName } from "@/content/rubric";
import { SCENARIO_BY_ID } from "@/content/scenarios";
import { TECHNIQUE_BY_ID } from "@/content/techniques";
import type { ComparisonFeedback } from "@/domain/types";
import { Card, Eyebrow, PageHeader, Tag } from "@/components/ui";
import { RubricList } from "@/components/Feedback";

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function WeeklyBars({ weeks }: { weeks: { weekStart: string; completed: number }[] }) {
  const max = Math.max(4, ...weeks.map((w) => w.completed));
  return (
    <figure>
      <div className="flex h-32 items-end gap-2" aria-hidden="true">
        {weeks.map((w) => (
          <div key={w.weekStart} className="group relative flex h-full flex-1 flex-col justify-end" title={`Week of ${fmtDate(w.weekStart)}: ${w.completed} sessions`}>
            <div className="w-full rounded-t-[4px] bg-accent" style={{ height: `${(w.completed / max) * 100}%`, minHeight: w.completed ? 4 : 0 }} />
            <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 rounded bg-ink px-1.5 py-0.5 text-[11px] text-bg group-hover:block">{w.completed}</span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2 border-t border-line pt-1 text-[11px] text-muted" aria-hidden="true">
        {weeks.map((w, i) => (
          <span key={w.weekStart} className="flex-1 text-center">
            {i === weeks.length - 1 ? "Now" : fmtDate(w.weekStart).replace(/ \w+$/, "")}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Completed sessions per week</caption>
        <thead>
          <tr>
            <th>Week starting</th>
            <th>Sessions</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => (
            <tr key={w.weekStart}>
              <td>{fmtDate(w.weekStart)}</td>
              <td>{w.completed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export default function ProgressPage() {
  const { sessions, assessments, reflections, loading } = useTrainingData();
  const [open, setOpen] = useState<string | null>(null);
  const completed = useMemo(() => sessions.filter((s) => s.completedAt).sort((a, b) => (a.completedAt! < b.completedAt! ? 1 : -1)), [sessions]);
  const weeks = useMemo(() => weeklyCompletedSessions(sessions), [sessions]);
  const stats = useMemo(() => pillarStats({ sessions, assessments }), [sessions, assessments]);
  const trends = useMemo(() => dimensionTrends(sessions, assessments, RUBRIC_VERSION), [sessions, assessments]);
  const themes = useMemo(() => recurringThemes(sessions), [sessions]);
  const techniques = useMemo(() => techniquesPractised(sessions), [sessions]);
  const retryRate = useMemo(() => secondAttemptRate(sessions), [sessions]);

  if (loading) return <p className="text-muted">Loading…</p>;

  const withTrend = trends.filter((t) => t.statement);
  const building = trends.filter((t) => !t.statement && t.observations > 0);

  return (
    <div className="space-y-5">
      <PageHeader title="Progress" subtitle="Observable behaviours over time. No single score, and no conclusions without enough evidence." />

      <div className="grid grid-cols-3 gap-3">
        <Card className="p-4">
          <Eyebrow>This week</Eyebrow>
          <p className="mt-1 font-serif text-3xl">{weeks.at(-1)?.completed ?? 0}</p>
        </Card>
        <Card className="p-4">
          <Eyebrow>All sessions</Eyebrow>
          <p className="mt-1 font-serif text-3xl">{completed.length}</p>
        </Card>
        <Card className="p-4">
          <Eyebrow>Second attempts</Eyebrow>
          <p className="mt-1 font-serif text-3xl">{retryRate === null ? "–" : `${Math.round(retryRate * 100)}%`}</p>
        </Card>
      </div>

      <Card>
        <h2 className="font-medium">Training frequency</h2>
        <p className="mb-4 text-sm text-muted">Completed sessions per week, last eight weeks.</p>
        <WeeklyBars weeks={weeks} />
      </Card>

      <Card>
        <h2 className="font-medium">Behaviour trends</h2>
        <p className="text-sm text-muted">
          Final-attempt ratings on comparable assessments ({RUBRIC_VERSION}). A trend appears after {MIN_TREND_OBSERVATIONS} ratings.
        </p>
        {withTrend.length === 0 && building.length === 0 && <p className="mt-3 text-sm text-muted">Complete a few sessions to start building evidence.</p>}
        <ul className="mt-3 divide-y divide-line">
          {withTrend.map((t) => (
            <li key={t.dimension} className="py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{DIMENSION_BY_ID[t.dimension].name}</span>
                <span className="text-xs text-muted">
                  earlier {t.earlierMean!.toFixed(1)} · recent {t.recentMean!.toFixed(1)} of 3 · {t.observations} ratings
                </span>
              </div>
              <p className="text-sm text-muted">{t.statement}</p>
            </li>
          ))}
          {building.map((t) => (
            <li key={t.dimension} className="py-3 text-sm">
              <span className="font-medium">{DIMENSION_BY_ID[t.dimension].name}</span>
              <span className="text-muted"> · building evidence ({t.observations} of {MIN_TREND_OBSERVATIONS})</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="font-medium">Development pillars</h2>
        <ul className="mt-3 divide-y divide-line">
          {PILLARS.map((p) => {
            const s = stats[p.id];
            return (
              <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-sm">
                <span className="font-medium">{p.name}</span>
                <span className="text-muted">
                  {s.sessions === 0
                    ? "Not practised yet"
                    : `${s.sessions} session${s.sessions === 1 ? "" : "s"} · last ${fmtDate(s.lastPractised!)}${s.observations >= 2 && s.recentMean !== null ? ` · recent ${s.recentMean.toFixed(1)} of 3` : ""}`}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="grid gap-5 sm:grid-cols-2">
        <Card>
          <h2 className="font-medium">Recurring themes</h2>
          {themes.length === 0 ? (
            <p className="mt-2 text-sm text-muted">A theme appears when the same area is your lowest-rated in two or more recent sessions.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {themes.map((t) => (
                <li key={t.dimension}>
                  {dimensionName(t.dimension)} <span className="text-muted">· {t.count} of last {t.of}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="font-medium">Techniques practised</h2>
          {techniques.length === 0 ? (
            <p className="mt-2 text-sm text-muted">None yet.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {techniques.map((t) => (
                <li key={t.techniqueId}>
                  {TECHNIQUE_BY_ID[t.techniqueId]?.name ?? t.techniqueId} <span className="text-muted">· {t.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="font-medium">Workplace reflections</h2>
        {reflections.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Log one from Practise after you try a technique at work.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {[...reflections]
              .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
              .map((r) => (
                <li key={r.id} className="py-3 text-sm">
                  <p className="font-medium">{r.situation}</p>
                  <p className="text-muted">
                    {TECHNIQUE_BY_ID[r.techniqueId]?.name} · {fmtDate(r.createdAt)}
                  </p>
                  <p className="mt-1">Outcome: {r.outcome}</p>
                  {r.nextImprovement && <p className="text-muted">Next: {r.nextImprovement}</p>}
                </li>
              ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="font-medium">Training history</h2>
        {completed.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Your completed sessions will appear here.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {completed.map((s) => {
              const a1 = assessments.find((a) => a.sessionId === s.id && a.attemptNumber === 1);
              const a2 = assessments.find((a) => a.sessionId === s.id && a.attemptNumber === 2);
              const change = withinSessionChange(s.id, assessments);
              const verdict = (a2?.feedback as ComparisonFeedback | undefined)?.change_verdict;
              return (
                <li key={s.id} className="py-3">
                  <button type="button" className="w-full text-left" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{SCENARIO_BY_ID[s.scenarioId]?.title ?? s.scenarioId}</span>
                      <Tag>{fmtDate(s.completedAt!)}</Tag>
                      {s.mode === "self" && <Tag tone="gold">self</Tag>}
                    </span>
                    <span className="block text-sm text-muted">
                      {verdict ? verdict.replace(/_/g, " ") : ""}
                      {change !== null ? ` · average change ${change >= 0 ? "+" : ""}${change.toFixed(1)}` : ""}
                    </span>
                  </button>
                  {open === s.id && (
                    <div className="mt-3 space-y-3 text-sm">
                      {a2 && <RubricList items={a2.rubric} compareWith={a1?.rubric} />}
                      {s.workplaceChallenge && <p className="text-muted">Challenge: {s.workplaceChallenge}</p>}
                      <p className="text-xs text-muted">
                        {a2?.model ? `Assessed by ${a2.model}, ${a2.promptVersion}, ${a2.rubricVersion}.` : "Self-assessed."} Difficulty {s.difficulty}.
                      </p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
