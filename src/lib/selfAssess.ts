import type { ComparisonFeedback, CoachingFeedback, DimensionId, Rating, RubricAssessment, Scenario } from "@/domain/types";
import { DIMENSION_BY_ID } from "@/content/rubric";
import { DIMENSION_GUIDANCE } from "@/content/guidance";
import { TECHNIQUE_BY_ID } from "@/content/techniques";

/**
 * Self-assessment mode: zero API cost. The learner rates their own response
 * against the same anchors; pre-authored guidance supplies the coaching.
 */

const val = (r: Rating) => (r === "N/A" ? -1 : Number(r));
const SELF_LIMITS = "Self-assessment against the behaviourally anchored rubric. Ratings reflect your own judgement, so compare them only with other self-assessments.";

function toRubric(ratings: { dimension: DimensionId; rating: Rating }[]): RubricAssessment[] {
  return ratings.map((r) => ({ ...r, evidence: "Self-rated." }));
}

export function selfFeedback(scenario: Scenario, ratings: { dimension: DimensionId; rating: Rating }[]): CoachingFeedback {
  const rated = ratings.filter((r) => r.rating !== "N/A");
  const sorted = [...(rated.length ? rated : ratings)].sort((a, b) => val(a.rating) - val(b.rating));
  const weakest = sorted[0];
  const strongest = sorted[sorted.length - 1];
  const g = DIMENSION_GUIDANCE[weakest.dimension];
  const technique = TECHNIQUE_BY_ID[scenario.techniqueId];
  return {
    strength:
      strongest && val(strongest.rating) >= 2
        ? `You rated ${DIMENSION_BY_ID[strongest.dimension].name.toLowerCase()} as your strongest area in this attempt.`
        : "You completed a full attempt, which gives you something concrete to improve.",
    priority_improvement: g.improvement,
    response_evidence: `You rated ${DIMENSION_BY_ID[weakest.dimension].name.toLowerCase()} at ${weakest.rating}. Compare your answer with the example response to see the gap.`,
    retry_instruction: `${g.instruction}${technique ? ` Use ${technique.name.split(":")[0]}.` : ""}`,
    example_alternative: g.alt(scenario),
    rubric_assessments: toRubric(ratings),
    assessment_limitations: SELF_LIMITS,
  };
}

export function selfComparison(
  scenario: Scenario,
  first: { dimension: DimensionId; rating: Rating }[],
  second: { dimension: DimensionId; rating: Rating }[],
  retryInstruction: string,
): ComparisonFeedback {
  const base = selfFeedback(scenario, second);
  let up = 0;
  let down = 0;
  const changes: string[] = [];
  for (const s of second) {
    const f = first.find((x) => x.dimension === s.dimension);
    if (!f || f.rating === "N/A" || s.rating === "N/A") continue;
    const d = val(s.rating) - val(f.rating);
    if (d > 0) up++;
    if (d < 0) down++;
    if (d !== 0) changes.push(`${DIMENSION_BY_ID[s.dimension].name}: you rated ${f.rating} then ${s.rating}.`);
  }
  const verdict: ComparisonFeedback["change_verdict"] = up && down ? "mixed" : up ? "improved" : down ? "declined" : "no_clear_change";
  const technique = TECHNIQUE_BY_ID[scenario.techniqueId];
  return {
    ...base,
    change_verdict: verdict,
    observed_changes: changes,
    remaining_development_area: base.priority_improvement,
    workplace_challenge: `This week, use ${technique?.name.split(":")[0] ?? "this technique"} once in a real conversation. Before you speak, remind yourself: ${retryInstruction.split(".")[0].toLowerCase()}.`,
  };
}
