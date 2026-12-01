import { DIMENSION_IDS, type CoachingAssessment, type DimensionId, type TrainingSession } from "./types";
import { finalAssessments, sessionMean } from "./selection";

/** Minimum comparable observations before any trend statement is shown. */
export const MIN_TREND_OBSERVATIONS = 4;

export interface DimensionTrend {
  dimension: DimensionId;
  observations: number;
  earlierMean: number | null;
  recentMean: number | null;
  /** Plain-language summary. Null when evidence is insufficient. */
  statement: string | null;
  points: { date: string; rating: number }[];
}

function startOfWeek(d: Date): Date {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = (x.getUTCDay() + 6) % 7; // Monday = 0
  x.setUTCDate(x.getUTCDate() - day);
  return x;
}

export function weeklyCompletedSessions(sessions: TrainingSession[], now = new Date(), weeks = 8) {
  const thisWeek = startOfWeek(now);
  const buckets = Array.from({ length: weeks }, (_, i) => {
    const start = new Date(thisWeek);
    start.setUTCDate(start.getUTCDate() - 7 * (weeks - 1 - i));
    return { weekStart: start.toISOString().slice(0, 10), completed: 0, deliberate: 0 };
  });
  for (const s of sessions) {
    if (!s.completedAt) continue;
    const wk = startOfWeek(new Date(s.completedAt)).toISOString().slice(0, 10);
    const b = buckets.find((x) => x.weekStart === wk);
    if (b) {
      b.completed++;
      b.deliberate++; // completed sessions always include two attempts and feedback
    }
  }
  return buckets;
}

/**
 * Trends compare only assessments with the same rubric version, on the final
 * attempt of each session. Mixing AI and self-assessment sources is avoided:
 * trends use the dominant source only.
 */
export function dimensionTrends(sessions: TrainingSession[], assessments: CoachingAssessment[], rubricVersion: string): DimensionTrend[] {
  const finals = [...finalAssessments({ sessions, assessments }).values()].filter((a) => a.rubricVersion === rubricVersion);
  const aiCount = finals.filter((a) => a.source === "ai").length;
  const source = aiCount >= finals.length - aiCount ? "ai" : "self";
  const comparable = finals.filter((a) => a.source === source).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));

  return DIMENSION_IDS.map((dimension) => {
    const points = comparable.flatMap((a) =>
      a.rubric
        .filter((r) => r.dimension === dimension && r.rating !== "N/A")
        .map((r) => ({ date: a.createdAt, rating: Number(r.rating) })),
    );
    if (points.length < MIN_TREND_OBSERVATIONS) {
      return { dimension, observations: points.length, earlierMean: null, recentMean: null, statement: null, points };
    }
    const half = Math.floor(points.length / 2);
    const mean = (xs: { rating: number }[]) => xs.reduce((s, p) => s + p.rating, 0) / xs.length;
    const earlier = mean(points.slice(0, half));
    const recent = mean(points.slice(-half));
    const diff = recent - earlier;
    const statement =
      Math.abs(diff) < 0.34
        ? "Broadly stable across your sessions so far."
        : diff > 0
          ? "Recent ratings are higher than your earlier ones."
          : "Recent ratings are lower than your earlier ones. Harder scenarios can cause this.";
    return { dimension, observations: points.length, earlierMean: earlier, recentMean: recent, statement, points };
  });
}

export function recurringThemes(sessions: TrainingSession[], lookback = 10) {
  const recent = sessions
    .filter((s) => s.completedAt && s.focusDimension)
    .sort((a, b) => (a.completedAt! < b.completedAt! ? 1 : -1))
    .slice(0, lookback);
  const counts = new Map<DimensionId, number>();
  for (const s of recent) counts.set(s.focusDimension!, (counts.get(s.focusDimension!) ?? 0) + 1);
  return [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .map(([dimension, count]) => ({ dimension, count, of: recent.length }));
}

export function techniquesPractised(sessions: TrainingSession[]) {
  const counts = new Map<string, number>();
  for (const s of sessions) if (s.completedAt) counts.set(s.techniqueId, (counts.get(s.techniqueId) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([techniqueId, count]) => ({ techniqueId, count }));
}

/** Share of sessions with a first attempt that went on to a second attempt. */
export function secondAttemptRate(sessions: TrainingSession[]): number | null {
  const started = sessions.filter((s) => s.stage !== "intro" && s.stage !== "attempt1");
  if (!started.length) return null;
  const continued = started.filter((s) => ["comparison", "transfer", "complete"].includes(s.stage));
  return continued.length / started.length;
}

/** Within-session change: mean of attempt 2 minus attempt 1 for the same session. */
export function withinSessionChange(sessionId: string, assessments: CoachingAssessment[]): number | null {
  const a1 = assessments.find((a) => a.sessionId === sessionId && a.attemptNumber === 1);
  const a2 = assessments.find((a) => a.sessionId === sessionId && a.attemptNumber === 2);
  const m1 = sessionMean(a1);
  const m2 = sessionMean(a2);
  return m1 === null || m2 === null ? null : m2 - m1;
}

/** The lowest-rated dimension on a final assessment, used for recurring themes. */
export function focusDimensionOf(a: CoachingAssessment | undefined): DimensionId | null {
  if (!a) return null;
  const rated = a.rubric.filter((r) => r.rating !== "N/A");
  if (!rated.length) return null;
  return [...rated].sort((x, y) => Number(x.rating) - Number(y.rating))[0].dimension;
}
