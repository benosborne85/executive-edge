import { describe, expect, it } from "vitest";
import { pillarDifficulty, pillarStats, selectDailySession, seededRandom } from "@/domain/selection";
import { dimensionTrends, recurringThemes, weeklyCompletedSessions, MIN_TREND_OBSERVATIONS } from "@/domain/progress";
import { SCENARIOS } from "@/content/scenarios";
import type { CoachingAssessment, PillarId, Rating, TrainingSession } from "@/domain/types";

let n = 0;
function makeSession(pillar: PillarId, daysAgo: number, ratings: Rating[], difficulty: TrainingSession["difficulty"] = "foundation", base = new Date("2026-12-01T09:00:00Z")) {
  const id = `s${n++}`;
  const at = new Date(base.getTime() - daysAgo * 86_400_000).toISOString();
  const scenario = SCENARIOS.find((s) => s.pillar === pillar && s.difficulty === difficulty) ?? SCENARIOS.find((s) => s.pillar === pillar)!;
  const session: TrainingSession = {
    id,
    scenarioId: scenario.id,
    pillar,
    techniqueId: scenario.techniqueId,
    difficulty,
    mode: "ai",
    selectionReason: "",
    stage: "complete",
    startedAt: at,
    completedAt: at,
    workplaceChallenge: null,
    focusDimension: "directness",
  };
  const assessment: CoachingAssessment = {
    id: `a${id}`,
    sessionId: id,
    attemptId: `t${id}`,
    attemptNumber: 2,
    source: "ai",
    scenarioId: scenario.id,
    rubricVersion: "rubric-v1",
    promptVersion: "coach-v1",
    difficulty,
    model: "m",
    provider: "p",
    feedback: null,
    rubric: scenario.dimensions.map((d, i) => ({ dimension: d, rating: ratings[i % ratings.length], evidence: "" })),
    createdAt: at,
  };
  return { session, assessment };
}

function history(items: ReturnType<typeof makeSession>[]) {
  return { sessions: items.map((i) => i.session), assessments: items.map((i) => i.assessment) };
}

const NOW = new Date("2026-12-01T09:00:00Z");
const profile = { priorities: [] as PillarId[], experience: "established" as const };

describe("seededRandom", () => {
  it("is deterministic per seed", () => {
    expect(seededRandom("a")()).toBe(seededRandom("a")());
    expect(seededRandom("a")()).not.toBe(seededRandom("b")());
  });
});

describe("selectDailySession", () => {
  it("returns a stable choice for the same day and history", () => {
    const a = selectDailySession(profile, { sessions: [], assessments: [] }, NOW);
    const b = selectDailySession(profile, { sessions: [], assessments: [] }, NOW);
    expect(a.scenario.id).toBe(b.scenario.id);
    expect(a.reason.length).toBeGreaterThan(10);
  });

  it("uses each bucket in roughly the configured proportions", () => {
    const counts = { priority: 0, reinforcement: 0, exploration: 0, manual: 0, path: 0 };
    const h = history([makeSession("brevity", 5, ["2"]), makeSession("gravitas", 6, ["1"])]);
    for (let d = 0; d < 400; d++) {
      const day = new Date(NOW.getTime() + d * 86_400_000);
      counts[selectDailySession(profile, h, day).bucket]++;
    }
    expect(counts.priority / 400).toBeGreaterThan(0.38);
    expect(counts.reinforcement / 400).toBeGreaterThan(0.2);
    expect(counts.exploration / 400).toBeGreaterThan(0.12);
  });

  it("targets the weakest evidenced pillar for priority sessions", () => {
    const h = history([
      makeSession("brevity", 1, ["3"]),
      makeSession("brevity", 2, ["3"]),
      makeSession("assertiveness", 1, ["0", "1"]),
      makeSession("assertiveness", 2, ["1"]),
    ]);
    const picks = Array.from({ length: 60 }, (_, d) => selectDailySession(profile, h, new Date(NOW.getTime() + d * 86_400_000))).filter((s) => s.bucket === "priority");
    expect(picks.length).toBeGreaterThan(0);
    for (const p of picks) expect(p.scenario.pillar).toBe("assertiveness");
  });

  it("honours user priorities when there is no evidence", () => {
    const picks = Array.from({ length: 40 }, (_, d) => selectDailySession({ ...profile, priorities: ["storytelling"] }, { sessions: [], assessments: [] }, new Date(NOW.getTime() + d * 86_400_000))).filter((s) => s.bucket === "priority");
    for (const p of picks) expect(p.scenario.pillar).toBe("storytelling");
  });

  it("avoids repeating a recently used scenario when alternatives exist", () => {
    const recent = makeSession("composure", 0, ["2"]);
    const h = history([recent]);
    for (let d = 0; d < 30; d++) {
      const sel = selectDailySession(profile, h, new Date(NOW.getTime() + d * 86_400_000));
      if (sel.scenario.pillar === "composure") expect(sel.scenario.id).not.toBe(recent.session.scenarioId);
    }
  });
});

describe("pillarDifficulty", () => {
  it("starts at foundation for non-senior users and intermediate for senior", () => {
    expect(pillarDifficulty("brevity", { sessions: [], assessments: [] }, { experience: "established" })).toBe("foundation");
    expect(pillarDifficulty("brevity", { sessions: [], assessments: [] }, { experience: "senior" })).toBe("intermediate");
  });

  it("promotes only after three strong comparable sessions", () => {
    const two = history([makeSession("brevity", 3, ["2", "3"]), makeSession("brevity", 2, ["3"])]);
    expect(pillarDifficulty("brevity", two, profile)).toBe("foundation");
    const three = history([makeSession("brevity", 3, ["2", "3"]), makeSession("brevity", 2, ["3"]), makeSession("brevity", 1, ["2"])]);
    expect(pillarDifficulty("brevity", three, profile)).toBe("intermediate");
  });

  it("does not promote when any rating is 0", () => {
    const h = history([makeSession("brevity", 3, ["3", "0"]), makeSession("brevity", 2, ["3"]), makeSession("brevity", 1, ["3"])]);
    expect(pillarDifficulty("brevity", h, profile)).toBe("foundation");
  });

  it("does not promote on streak alone (low ratings)", () => {
    const h = history(Array.from({ length: 10 }, (_, i) => makeSession("brevity", i + 1, ["1"])));
    expect(pillarDifficulty("brevity", h, profile)).toBe("foundation");
  });

  it("steps down after two weak sessions at a higher level", () => {
    const h = history([
      makeSession("brevity", 6, ["3"], "foundation"),
      makeSession("brevity", 5, ["3"], "foundation"),
      makeSession("brevity", 4, ["3"], "foundation"),
      makeSession("brevity", 2, ["0"], "intermediate"),
      makeSession("brevity", 1, ["0"], "intermediate"),
    ]);
    expect(pillarDifficulty("brevity", h, profile)).toBe("foundation");
  });
});

describe("progress", () => {
  it("withholds trend statements until enough observations exist", () => {
    const few = history([makeSession("brevity", 2, ["1"])]);
    const t = dimensionTrends(few.sessions, few.assessments, "rubric-v1").find((x) => x.dimension === "directness")!;
    expect(t.observations).toBeLessThan(MIN_TREND_OBSERVATIONS);
    expect(t.statement).toBeNull();
  });

  it("reports an improving trend when recent ratings are higher", () => {
    const h = history([
      makeSession("brevity", 8, ["0"]),
      makeSession("brevity", 7, ["1"]),
      makeSession("brevity", 2, ["3"]),
      makeSession("brevity", 1, ["3"]),
    ]);
    const t = dimensionTrends(h.sessions, h.assessments, "rubric-v1").find((x) => x.dimension === "directness")!;
    expect(t.statement).toMatch(/higher/);
  });

  it("ignores assessments from a different rubric version", () => {
    const h = history([makeSession("brevity", 3, ["0"]), makeSession("brevity", 2, ["0"]), makeSession("brevity", 1, ["3"]), makeSession("brevity", 0, ["3"])]);
    const t = dimensionTrends(h.sessions, h.assessments, "rubric-v2").find((x) => x.dimension === "directness")!;
    expect(t.observations).toBe(0);
  });

  it("counts weekly sessions and recurring themes", () => {
    const h = history([makeSession("brevity", 0, ["1"]), makeSession("gravitas", 1, ["1"])]);
    expect(weeklyCompletedSessions(h.sessions, NOW).at(-1)!.completed).toBeGreaterThanOrEqual(1);
    expect(recurringThemes(h.sessions)[0]).toMatchObject({ dimension: "directness", count: 2 });
  });

  it("computes pillar stats from final attempts", () => {
    const h = history([makeSession("listening", 1, ["2"]), makeSession("listening", 2, ["0"])]);
    const s = pillarStats(h).listening;
    expect(s.sessions).toBe(2);
    expect(s.recentMean).toBeCloseTo(1);
  });
});
