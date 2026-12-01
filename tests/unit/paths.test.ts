import { describe, expect, it } from "vitest";
import { DIAGNOSTIC_QUESTIONS } from "@/content/diagnostic";
import { LEARNING_PATHS, PATH_BY_ID } from "@/content/paths";
import { SCENARIOS, SCENARIO_BY_ID } from "@/content/scenarios";
import { TECHNIQUE_BY_ID } from "@/content/techniques";
import { diagnosticPrior, isComplete, itemScore, recommendPath, scoreDiagnostic, type Answers } from "@/domain/diagnostic";
import { activePathProgress, pathProgress } from "@/domain/paths";
import { selectTodaySession } from "@/domain/selection";
import { PILLAR_IDS, type PillarId, type TrainingSession } from "@/domain/types";

function answersWith(fn: (pillar: PillarId) => number): Answers {
  // fn returns the desired effectiveness score (0 to 4); reverse items are inverted back to raw answers.
  return Object.fromEntries(DIAGNOSTIC_QUESTIONS.map((q) => [q.id, q.reverse ? 4 - fn(q.pillar) : fn(q.pillar)]));
}

function done(scenarioId: string, i = 0): TrainingSession {
  const sc = SCENARIO_BY_ID[scenarioId];
  const at = new Date(Date.UTC(2026, 10, 1 + i)).toISOString();
  return { id: `x${scenarioId}${i}`, scenarioId, pillar: sc.pillar, techniqueId: sc.techniqueId, difficulty: sc.difficulty, mode: "ai", selectionReason: "", stage: "complete", startedAt: at, completedAt: at, workplaceChallenge: null, focusDimension: null } as TrainingSession;
}

describe("diagnostic content", () => {
  it("has two questions per pillar with unique ids", () => {
    expect(new Set(DIAGNOSTIC_QUESTIONS.map((q) => q.id)).size).toBe(DIAGNOSTIC_QUESTIONS.length);
    for (const p of PILLAR_IDS) expect(DIAGNOSTIC_QUESTIONS.filter((q) => q.pillar === p)).toHaveLength(2);
  });
});

describe("scoreDiagnostic", () => {
  it("reverse-scores negatively worded items", () => {
    const rev = DIAGNOSTIC_QUESTIONS.find((q) => q.reverse)!;
    const fwd = DIAGNOSTIC_QUESTIONS.find((q) => !q.reverse)!;
    expect(itemScore(rev.id, 4)).toBe(0);
    expect(itemScore(fwd.id, 4)).toBe(4);
  });

  it("requires every question", () => {
    const a = answersWith(() => 2);
    expect(isComplete(a)).toBe(true);
    delete a[DIAGNOSTIC_QUESTIONS[0].id];
    expect(isComplete(a)).toBe(false);
  });

  it("orders weakest first and bands three focus areas", () => {
    const low: PillarId[] = ["composure", "assertiveness", "listening"];
    const r = scoreDiagnostic(answersWith((p) => (low.includes(p) ? 0 : p === "brevity" || p === "influence" ? 4 : 2)));
    expect(r.filter((x) => x.band === "focus").map((x) => x.pillar).sort()).toEqual([...low].sort());
    expect(r.filter((x) => x.band === "strength").map((x) => x.pillar).sort()).toEqual(["brevity", "influence"]);
    expect(r[0].score).toBe(0);
  });

  it("does not call anything a strength when all answers are equal", () => {
    const r = scoreDiagnostic(answersWith(() => 2));
    expect(r.some((x) => x.band === "strength")).toBe(false);
  });

  it("recommends the path covering the two weakest paired pillars", () => {
    const r = scoreDiagnostic(answersWith((p) => (p === "composure" || p === "assertiveness" ? 0 : 3)));
    expect(recommendPath(r).id).toBe("composure-under-fire");
    const r2 = scoreDiagnostic(answersWith((p) => (p === "brevity" || p === "gravitas" ? 1 : 3)));
    expect(recommendPath(r2).id).toBe("lead-with-the-answer");
  });

  it("always includes the single weakest pillar", () => {
    const r = scoreDiagnostic(answersWith((p) => (p === "strategic" ? 0 : p === "listening" || p === "influence" ? 1 : 4)));
    expect(recommendPath(r).pillars).toContain("strategic");
  });

  it("maps scores onto the 0 to 3 rubric scale as a prior", () => {
    const prior = diagnosticPrior(answersWith((p) => (p === "brevity" ? 0 : 4)));
    expect(prior.brevity).toBe(0);
    expect(prior.gravitas).toBe(3);
    expect(diagnosticPrior({})).toEqual({});
  });
});

describe("learning paths", () => {
  it("cover every scenario exactly once with valid references", () => {
    const ids = LEARNING_PATHS.flatMap((p) => p.modules.flatMap((m) => m.scenarioIds));
    expect(ids.length).toBe(SCENARIOS.length);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(SCENARIO_BY_ID[id]).toBeDefined();
    for (const p of LEARNING_PATHS) for (const m of p.modules) expect(TECHNIQUE_BY_ID[m.focusTechniqueId]).toBeDefined();
  });

  it("give every pillar a home path", () => {
    const covered = new Set(LEARNING_PATHS.flatMap((p) => p.pillars));
    for (const p of PILLAR_IDS) expect(covered.has(p)).toBe(true);
  });

  it("unlock modules in order and point to the next step", () => {
    const path = LEARNING_PATHS[0];
    const fresh = pathProgress(path, []);
    expect(fresh.modules.map((m) => m.unlocked)).toEqual(path.modules.map((_, i) => i === 0));
    expect(fresh.next?.scenario.id).toBe(path.modules[0].scenarioIds[0]);

    const first = path.modules[0].scenarioIds.map((id, i) => done(id, i));
    const after = pathProgress(path, first);
    expect(after.modules[0].done).toBe(true);
    expect(after.modules[1].unlocked).toBe(true);
    expect(after.current?.index).toBe(1);
    expect(after.next?.scenario.id).toBe(path.modules[1].scenarioIds[0]);
  });

  it("reports completion when every session is done", () => {
    const path = LEARNING_PATHS[2];
    const all = path.modules.flatMap((m) => m.scenarioIds).map((id, i) => done(id, i));
    const p = pathProgress(path, all);
    expect(p.done).toBe(true);
    expect(p.next).toBeNull();
    expect(activePathProgress("nope", [])).toBeNull();
  });
});

describe("selectTodaySession", () => {
  const profile = { priorities: [] as PillarId[], experience: "established" as const };

  it("follows the active path first", () => {
    const sel = selectTodaySession({ ...profile, activePathId: "win-support" }, { sessions: [], assessments: [] });
    expect(sel.bucket).toBe("path");
    expect(sel.scenario.id).toBe(PATH_BY_ID["win-support"].modules[0].scenarioIds[0]);
    expect(sel.reason).toMatch(/module 1/);
  });

  it("falls back to the adaptive mix without a path", () => {
    const sel = selectTodaySession(profile, { sessions: [], assessments: [] });
    expect(sel.bucket).not.toBe("path");
  });
});
