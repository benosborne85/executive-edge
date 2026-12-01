import { DIFFICULTIES, PILLAR_IDS, type CoachingAssessment, type Difficulty, type PillarId, type Scenario, type TrainingSession, type UserProfile } from "./types";
import { SCENARIOS } from "@/content/scenarios";
import { pillarName } from "@/content/pillars";
import { diagnosticPrior } from "./diagnostic";
import { activePathProgress } from "./paths";

/**
 * Transparent, deterministic session selection.
 *
 * Product hypotheses (configurable, not validated learning parameters):
 * - 50% priority development areas
 * - 30% spaced reinforcement of previously practised pillars
 * - 20% exploration of other pillars
 *
 * Difficulty rises only after repeated evidence of success on comparable
 * exercises, never because of a streak.
 */

export interface SelectionWeights {
  priority: number;
  reinforcement: number;
  exploration: number;
}
export const DEFAULT_WEIGHTS: SelectionWeights = { priority: 0.5, reinforcement: 0.3, exploration: 0.2 };

/** Minimum days before a pillar counts as due for spaced reinforcement. */
export const REINFORCEMENT_MIN_DAYS = 2;
/** Completed sessions at a level, with strong final ratings, before stepping up. */
export const PROMOTION_EVIDENCE = 3;
export const PROMOTION_MEAN = 2.0;
export const DEMOTION_MEAN = 1.0;
/** Scenarios used within this many recent sessions are avoided where possible. */
export const RECENT_SCENARIO_WINDOW = 8;

export interface History {
  sessions: TrainingSession[];
  assessments: CoachingAssessment[];
}

export interface PillarStats {
  pillar: PillarId;
  sessions: number;
  lastPractised: string | null;
  /** Mean of numeric ratings on final attempts in the most recent 5 sessions. Null if no evidence. */
  recentMean: number | null;
  observations: number;
}

export interface Selection {
  scenario: Scenario;
  bucket: "priority" | "reinforcement" | "exploration" | "manual" | "path";
  reason: string;
  difficulty: Difficulty;
}

/** Small deterministic PRNG (mulberry32) so the daily choice is stable for a given day. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function numeric(rating: string): number | null {
  return rating === "N/A" ? null : Number(rating);
}

/** Final assessment per completed session (attempt 2 if present, else attempt 1). */
export function finalAssessments(history: History): Map<string, CoachingAssessment> {
  const map = new Map<string, CoachingAssessment>();
  for (const a of history.assessments) {
    const existing = map.get(a.sessionId);
    if (!existing || a.attemptNumber > existing.attemptNumber) map.set(a.sessionId, a);
  }
  return map;
}

export function sessionMean(a: CoachingAssessment | undefined): number | null {
  if (!a) return null;
  const vals = a.rubric.map((r) => numeric(r.rating)).filter((v): v is number => v !== null);
  return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
}

export function pillarStats(history: History): Record<PillarId, PillarStats> {
  const finals = finalAssessments(history);
  const completed = history.sessions
    .filter((s) => s.completedAt)
    .sort((a, b) => (a.completedAt! < b.completedAt! ? 1 : -1));
  const out = {} as Record<PillarId, PillarStats>;
  for (const pillar of PILLAR_IDS) {
    const ps = completed.filter((s) => s.pillar === pillar);
    const means = ps
      .slice(0, 5)
      .map((s) => sessionMean(finals.get(s.id)))
      .filter((v): v is number => v !== null);
    out[pillar] = {
      pillar,
      sessions: ps.length,
      lastPractised: ps[0]?.completedAt ?? null,
      recentMean: means.length ? means.reduce((s, v) => s + v, 0) / means.length : null,
      observations: means.length,
    };
  }
  return out;
}

export function startingDifficulty(profile: Pick<UserProfile, "experience">): Difficulty {
  return profile.experience === "senior" ? "intermediate" : "foundation";
}

/**
 * Current difficulty for a pillar. Steps up after PROMOTION_EVIDENCE completed
 * sessions at the current level with a final mean ≥ PROMOTION_MEAN and no
 * rating of 0. Steps down after two consecutive sessions below DEMOTION_MEAN.
 */
export function pillarDifficulty(pillar: PillarId, history: History, profile: Pick<UserProfile, "experience">): Difficulty {
  const finals = finalAssessments(history);
  const ordered = history.sessions
    .filter((s) => s.completedAt && s.pillar === pillar)
    .sort((a, b) => (a.completedAt! < b.completedAt! ? -1 : 1));
  let level = DIFFICULTIES.indexOf(startingDifficulty(profile));
  let streakAtLevel: number[] = [];
  for (const s of ordered) {
    if (DIFFICULTIES.indexOf(s.difficulty) !== level) continue;
    const a = finals.get(s.id);
    const mean = sessionMean(a);
    if (mean === null) continue;
    const hasZero = a!.rubric.some((r) => r.rating === "0");
    streakAtLevel.push(hasZero ? Math.min(mean, PROMOTION_MEAN - 0.01) : mean);
    const lastN = streakAtLevel.slice(-PROMOTION_EVIDENCE);
    if (lastN.length === PROMOTION_EVIDENCE && lastN.every((m) => m >= PROMOTION_MEAN) && level < DIFFICULTIES.length - 1) {
      level++;
      streakAtLevel = [];
      continue;
    }
    const lastTwo = streakAtLevel.slice(-2);
    if (lastTwo.length === 2 && lastTwo.every((m) => m < DEMOTION_MEAN) && level > 0) {
      level--;
      streakAtLevel = [];
    }
  }
  return DIFFICULTIES[level];
}

function daysBetween(fromIso: string, to: Date): number {
  return (to.getTime() - new Date(fromIso).getTime()) / 86_400_000;
}

export function pickScenario(pillar: PillarId, difficulty: Difficulty, history: History, rand: () => number, scenarios: Scenario[] = SCENARIOS): Scenario {
  const recentIds = new Set(
    [...history.sessions]
      .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
      .slice(0, RECENT_SCENARIO_WINDOW)
      .map((s) => s.scenarioId),
  );
  const inPillar = scenarios.filter((s) => s.pillar === pillar);
  const target = DIFFICULTIES.indexOf(difficulty);
  const ranked = [...inPillar].sort((a, b) => {
    const da = Math.abs(DIFFICULTIES.indexOf(a.difficulty) - target) + (recentIds.has(a.id) ? 10 : 0);
    const db = Math.abs(DIFFICULTIES.indexOf(b.difficulty) - target) + (recentIds.has(b.id) ? 10 : 0);
    return da - db || a.id.localeCompare(b.id);
  });
  const bestScore = (s: Scenario) => Math.abs(DIFFICULTIES.indexOf(s.difficulty) - target) + (recentIds.has(s.id) ? 10 : 0);
  const top = ranked.filter((s) => bestScore(s) === bestScore(ranked[0]));
  return top[Math.floor(rand() * top.length)] ?? ranked[0];
}

export function selectDailySession(
  profile: Pick<UserProfile, "priorities" | "experience"> & Partial<Pick<UserProfile, "diagnostic">>,
  history: History,
  now: Date = new Date(),
  weights: SelectionWeights = DEFAULT_WEIGHTS,
): Selection {
  const completedToday = history.sessions.filter((s) => s.completedAt?.slice(0, 10) === now.toISOString().slice(0, 10)).length;
  const rand = seededRandom(`${now.toISOString().slice(0, 10)}#${completedToday}#${history.sessions.length}`);
  const stats = pillarStats(history);
  const all = [...PILLAR_IDS];

  // Priority: lowest recent evidence first; the starting questionnaire is the
  // prior until sessions provide evidence; user priorities break ties.
  const prior = diagnosticPrior(profile.diagnostic?.answers);
  const priorityScore = (p: PillarId) => {
    const s = stats[p];
    const userBoost = profile.priorities.includes(p) ? -0.75 : 0;
    const evidence = s.recentMean ?? prior[p] ?? 1.5; // unknown sits mid-scale
    return evidence + userBoost;
  };
  const priorityRanked = [...all].sort((a, b) => priorityScore(a) - priorityScore(b) || a.localeCompare(b));

  const practised = all.filter((p) => stats[p].lastPractised);
  const due = practised
    .filter((p) => daysBetween(stats[p].lastPractised!, now) >= REINFORCEMENT_MIN_DAYS)
    .sort((a, b) => (stats[a].lastPractised! < stats[b].lastPractised! ? -1 : 1));
  const unexplored = [...all].sort((a, b) => stats[a].sessions - stats[b].sessions || a.localeCompare(b));

  const r = rand();
  let bucket: Selection["bucket"];
  if (r < weights.priority) bucket = "priority";
  else if (r < weights.priority + weights.reinforcement) bucket = "reinforcement";
  else bucket = "exploration";
  if (bucket === "reinforcement" && due.length === 0) bucket = "priority";

  let pillar: PillarId;
  let reason: string;
  if (bucket === "priority") {
    pillar = priorityRanked[0];
    const s = stats[pillar];
    reason =
      s.recentMean !== null && s.observations >= 2
        ? `Priority area: your recent ${pillarName(pillar)} ratings average ${s.recentMean.toFixed(1)} of 3.`
        : prior[pillar] !== undefined && s.recentMean === null
          ? `Priority area: your questionnaire suggests ${pillarName(pillar)} as a focus.`
          : profile.priorities.includes(pillar)
          ? `Priority area: you chose ${pillarName(pillar)} as a development priority.`
          : `Priority area: building evidence in ${pillarName(pillar)}.`;
  } else if (bucket === "reinforcement") {
    pillar = due[0];
    const days = Math.floor(daysBetween(stats[pillar].lastPractised!, now));
    reason = `Spaced reinforcement: you last practised ${pillarName(pillar)} ${days} days ago.`;
  } else {
    pillar = unexplored[0];
    reason =
      stats[pillar].sessions === 0
        ? `Exploration: you haven't practised ${pillarName(pillar)} yet.`
        : `Exploration: ${pillarName(pillar)} is one of your least practised areas.`;
  }

  const difficulty = pillarDifficulty(pillar, history, profile);
  const scenario = pickScenario(pillar, difficulty, history, rand);
  return { scenario, bucket, reason, difficulty };
}

/**
 * Today's recommendation. With an active learning path, the next step in the
 * path comes first; otherwise (or once the path is finished) the adaptive mix.
 */
export function selectTodaySession(
  profile: Pick<UserProfile, "priorities" | "experience"> & Partial<Pick<UserProfile, "diagnostic" | "activePathId">>,
  history: History,
  now: Date = new Date(),
): Selection & { pathTitle?: string; moduleTitle?: string } {
  const progress = activePathProgress(profile.activePathId, history.sessions);
  if (progress?.next) {
    const { scenario, module } = progress.next;
    return {
      scenario,
      bucket: "path",
      difficulty: scenario.difficulty,
      reason: `${progress.path.title}, module ${module.index + 1}: ${module.module.title} (${module.completed + 1} of ${module.total}).`,
      pathTitle: progress.path.title,
      moduleTitle: module.module.title,
    };
  }
  return selectDailySession(profile, history, now);
}
