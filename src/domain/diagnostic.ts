import { DIAGNOSTIC_QUESTIONS } from "@/content/diagnostic";
import { LEARNING_PATHS, type LearningPath } from "@/content/paths";
import { PILLAR_IDS, type PillarId } from "./types";

export type Answers = Record<string, number>;

export interface PillarResult {
  pillar: PillarId;
  /** 0 to 4, higher means the effective behaviour is reported more often. */
  score: number;
  band: "focus" | "developing" | "strength";
}

/** Converts a raw answer (0 = Rarely ... 4 = Almost always) into an effectiveness score. */
export function itemScore(questionId: string, answer: number): number {
  const q = DIAGNOSTIC_QUESTIONS.find((x) => x.id === questionId);
  if (!q) return 0;
  return q.reverse ? 4 - answer : answer;
}

export function isComplete(answers: Answers): boolean {
  return DIAGNOSTIC_QUESTIONS.every((q) => Number.isInteger(answers[q.id]));
}

/**
 * Per-pillar results, weakest first. Bands are relative to this person's own
 * answers, because self-report scales differ between people: the lowest three
 * pillars are focus areas and the highest two are relative strengths.
 */
export function scoreDiagnostic(answers: Answers): PillarResult[] {
  const raw = PILLAR_IDS.map((pillar) => {
    const items = DIAGNOSTIC_QUESTIONS.filter((q) => q.pillar === pillar && Number.isInteger(answers[q.id]));
    const score = items.length ? items.reduce((s, q) => s + itemScore(q.id, answers[q.id]), 0) / items.length : 2;
    return { pillar, score };
  });
  const order = [...raw].sort((a, b) => a.score - b.score || PILLAR_IDS.indexOf(a.pillar) - PILLAR_IDS.indexOf(b.pillar));
  return order.map((r, i) => ({
    ...r,
    band: i < 3 ? "focus" : i >= order.length - 2 && r.score > order[2].score ? "strength" : "developing",
  }));
}

/**
 * The path that contains the weakest pillar, so the recommendation always
 * matches the top focus area. Ties go to the lowest combined score.
 */
export function recommendPath(results: PillarResult[]): LearningPath {
  const score = (p: PillarId) => results.find((r) => r.pillar === p)?.score ?? 2;
  const key = (path: LearningPath) => [Math.min(score(path.pillars[0]), score(path.pillars[1])), score(path.pillars[0]) + score(path.pillars[1])];
  return [...LEARNING_PATHS].sort((a, b) => key(a)[0] - key(b)[0] || key(a)[1] - key(b)[1])[0];
}

/** Maps diagnostic scores (0 to 4) onto the rubric scale (0 to 3) as a prior for selection. */
export function diagnosticPrior(answers: Answers | null | undefined): Partial<Record<PillarId, number>> {
  if (!answers || !isComplete(answers)) return {};
  return Object.fromEntries(scoreDiagnostic(answers).map((r) => [r.pillar, (r.score / 4) * 3]));
}
