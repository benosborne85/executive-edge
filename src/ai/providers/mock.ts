import type { DimensionId, Rating, Scenario } from "@/domain/types";
import { DIMENSION_BY_ID } from "@/content/rubric";
import { TECHNIQUE_BY_ID } from "@/content/techniques";
import { DIMENSION_GUIDANCE } from "@/content/guidance";
import { heuristicRating, measureText } from "../heuristics";
import type { CoachingFeedbackOutput, ComparisonFeedbackOutput } from "../contracts";
import type { CoachProvider, ProviderResult } from "./types";

/**
 * Deterministic mock coach for development, automated tests and demos. It
 * applies transparent text heuristics, so its feedback is plausible but
 * shallow. It never calls a network service and costs nothing.
 */

function ratingValue(r: Rating): number {
  return r === "N/A" ? -1 : Number(r);
}

function quote(text: string, max = 160): string {
  const t = text.trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function assess(scenario: Scenario, text: string) {
  return scenario.dimensions.map((dimension) => {
    const rating = heuristicRating(dimension, text, scenario);
    return { dimension, rating, evidence: `Heuristic: ${DIMENSION_BY_ID[dimension].question}` };
  });
}

function lowest(rubric: { dimension: DimensionId; rating: Rating }[]) {
  return [...rubric].sort((a, b) => ratingValue(a.rating) - ratingValue(b.rating))[0];
}
function highest(rubric: { dimension: DimensionId; rating: Rating }[]) {
  return [...rubric].sort((a, b) => ratingValue(b.rating) - ratingValue(a.rating))[0];
}

const LIMITATIONS =
  "Mock coach: these ratings come from simple text patterns (length, opening sentence, keywords), not an understanding of meaning. Use AI coaching or self-assessment for a real judgement.";

function estimateTokens(text: string) {
  return Math.ceil(text.length / 4);
}

export function mockEvaluate(scenario: Scenario, attempt: string): CoachingFeedbackOutput {
  const m = measureText(attempt, scenario.responseSeconds);
  const rubric = assess(scenario, attempt);
  const weak = lowest(rubric);
  const strong = highest(rubric);
  const imp = DIMENSION_GUIDANCE[weak.dimension];
  const technique = TECHNIQUE_BY_ID[scenario.techniqueId];
  const strength =
    ratingValue(strong.rating) >= 2
      ? `${DIMENSION_BY_ID[strong.dimension].name} is a relative strength in this attempt.`
      : "You made a genuine attempt at the scenario, which gives us something concrete to improve.";
  return {
    strength,
    priority_improvement: imp.improvement,
    response_evidence: m.words < 5 ? "The response is too short to assess." : `You opened with: "${quote(m.firstSentence)}"`,
    retry_instruction: `${imp.instruction}${technique ? ` Use ${technique.name.split(":")[0]}.` : ""}`,
    example_alternative: imp.alt(scenario),
    rubric_assessments: rubric,
    assessment_limitations: LIMITATIONS,
  };
}

export function mockCompare(scenario: Scenario, first: string, second: string, retryInstruction: string): ComparisonFeedbackOutput {
  const before = assess(scenario, first);
  const after = assess(scenario, second);
  const base = mockEvaluate(scenario, second);
  const changes: string[] = [];
  let delta = 0;
  let ups = 0;
  let downs = 0;
  for (const a of after) {
    const b = before.find((x) => x.dimension === a.dimension)!;
    const d = ratingValue(a.rating) - ratingValue(b.rating);
    delta += d;
    if (d > 0) ups++;
    if (d < 0) downs++;
    if (d !== 0) {
      changes.push(`${DIMENSION_BY_ID[a.dimension].name}: ${b.rating} to ${a.rating} on the heuristic scale.`);
    }
  }
  const m1 = measureText(first, scenario.responseSeconds);
  const m2 = measureText(second, scenario.responseSeconds);
  if (m1.firstSentence !== m2.firstSentence) {
    changes.push(`Opening changed from "${quote(m1.firstSentence, 80)}" to "${quote(m2.firstSentence, 80)}".`);
  }
  if (m1.words !== m2.words) changes.push(`Length changed from ${m1.words} to ${m2.words} words.`);
  const verdict: ComparisonFeedbackOutput["change_verdict"] =
    first.trim() === second.trim() ? "no_clear_change" : ups > 0 && downs > 0 ? "mixed" : delta > 0 ? "improved" : delta < 0 ? "declined" : "no_clear_change";
  const weak = lowest(after);
  const technique = TECHNIQUE_BY_ID[scenario.techniqueId];
  return {
    ...base,
    change_verdict: verdict,
    observed_changes: changes.slice(0, 5),
    remaining_development_area: DIMENSION_GUIDANCE[weak.dimension].improvement,
    workplace_challenge: `In your next meeting this week, use ${technique?.name.split(":")[0] ?? "the technique"} once, deliberately. Focus on this: ${retryInstruction.split(".")[0].toLowerCase()}.`,
  };
}

export class MockCoachProvider implements CoachProvider {
  readonly name = "mock";
  readonly model = "mock-heuristic-v1";

  async evaluate(input: { scenario: Scenario; attempt: string }): Promise<ProviderResult<CoachingFeedbackOutput>> {
    const output = mockEvaluate(input.scenario, input.attempt);
    return {
      output,
      model: this.model,
      usage: { inputTokens: estimateTokens(input.attempt) + 800, outputTokens: estimateTokens(JSON.stringify(output)) },
    };
  }

  async compare(input: {
    scenario: Scenario;
    firstAttempt: string;
    secondAttempt: string;
    retryInstruction: string;
  }): Promise<ProviderResult<ComparisonFeedbackOutput>> {
    const output = mockCompare(input.scenario, input.firstAttempt, input.secondAttempt, input.retryInstruction);
    return {
      output,
      model: this.model,
      usage: {
        inputTokens: estimateTokens(input.firstAttempt + input.secondAttempt) + 900,
        outputTokens: estimateTokens(JSON.stringify(output)),
      },
    };
  }
}
