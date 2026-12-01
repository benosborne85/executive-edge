import type { DimensionId } from "@/domain/types";

/**
 * Behaviourally anchored rubric. Bump RUBRIC_VERSION whenever an anchor's
 * meaning changes, so longitudinal comparisons only compare like with like.
 */
export const RUBRIC_VERSION = "rubric-v1";

export const RATING_SCALE = [
  { rating: "0", label: "Absent", definition: "Target behaviour absent" },
  { rating: "1", label: "Attempted", definition: "Attempted but ineffective or incomplete" },
  { rating: "2", label: "Effective", definition: "Demonstrated effectively" },
  { rating: "3", label: "Precise", definition: "Demonstrated consistently and precisely" },
  { rating: "N/A", label: "Not assessed", definition: "Insufficient evidence or not applicable" },
] as const;

export interface DimensionDefinition {
  id: DimensionId;
  name: string;
  question: string;
  anchors: { 0: string; 1: string; 2: string; 3: string };
}

export const DIMENSIONS: DimensionDefinition[] = [
  {
    id: "directness",
    name: "Directness",
    question: "Does the response answer the question or state the position early?",
    anchors: {
      0: "The question is not answered, or the answer is buried at the end.",
      1: "An answer appears but after preamble or context-setting.",
      2: "The answer or position is in the first sentence or two.",
      3: "The opening sentence alone gives a complete, unambiguous answer.",
    },
  },
  {
    id: "clarity",
    name: "Clarity",
    question: "Could the listener repeat the main message accurately?",
    anchors: {
      0: "The main message cannot be identified.",
      1: "A message is present but obscured by jargon, hedging or competing points.",
      2: "The main message is clear in plain language.",
      3: "Every sentence supports one clear, plainly stated message.",
    },
  },
  {
    id: "concision",
    name: "Concision",
    question: "Is every sentence necessary?",
    anchors: {
      0: "Mostly repetition, filler or unnecessary detail.",
      1: "Noticeable repetition or detail that could be cut.",
      2: "Little that could be removed without losing meaning.",
      3: "Nothing could be removed; the response is as short as it can be.",
    },
  },
  {
    id: "strategic_relevance",
    name: "Strategic relevance",
    question: "Does the response connect to business outcomes, risk or value?",
    anchors: {
      0: "No link to business outcomes; purely operational or technical.",
      1: "Outcomes are mentioned generically.",
      2: "Specific outcomes or trade-offs relevant to this audience are named.",
      3: "Outcomes, trade-offs and the decision they inform are explicitly connected.",
    },
  },
  {
    id: "structure",
    name: "Argument structure",
    question: "Is there a recognisable, logical structure?",
    anchors: {
      0: "No discernible structure.",
      1: "Partial structure, or the structure is hard to follow.",
      2: "A clear structure (for example the recommended technique) is followed.",
      3: "The structure is followed precisely and signposted for the listener.",
    },
  },
  {
    id: "stakeholder_awareness",
    name: "Stakeholder awareness",
    question: "Does the response address this stakeholder's objective and concern?",
    anchors: {
      0: "The stakeholder's concern is ignored.",
      1: "The concern is acknowledged but not addressed.",
      2: "The concern is addressed in terms that matter to this stakeholder.",
      3: "The concern is named, addressed and used to frame the whole response.",
    },
  },
  {
    id: "evidence_reasoning",
    name: "Evidence and reasoning",
    question: "Are claims supported by reasons, data or examples?",
    anchors: {
      0: "Assertions only.",
      1: "Some support, but vague or weakly connected to the claim.",
      2: "Key claims are supported by specific reasons or evidence.",
      3: "Evidence is specific, proportionate and directly tied to the recommendation.",
    },
  },
  {
    id: "recommendation_quality",
    name: "Quality of recommendation",
    question: "Is there a clear recommendation or decision request?",
    anchors: {
      0: "No recommendation or ask.",
      1: "A recommendation is implied or hedged.",
      2: "A clear recommendation or decision request is stated.",
      3: "A specific, actionable ask with owner, scope or timing is stated.",
    },
  },
  {
    id: "constructive_challenge",
    name: "Constructive challenge",
    question: "Is disagreement or challenge expressed respectfully and specifically?",
    anchors: {
      0: "Challenge is avoided, or is personal or combative.",
      1: "Challenge is vague, apologetic or over-qualified.",
      2: "Challenge is specific, respectful and grounded in shared goals.",
      3: "Challenge is specific, respectful and paired with a constructive alternative.",
    },
  },
  {
    id: "uncertainty_handling",
    name: "Handling uncertainty",
    question: "Is uncertainty acknowledged honestly without undermining the message?",
    anchors: {
      0: "Uncertainty is ignored, or overstated so the message collapses.",
      1: "Uncertainty is acknowledged with excessive hedging or none of its impact.",
      2: "Uncertainty is stated plainly with what is known and unknown.",
      3: "Uncertainty is calibrated and paired with how it will be resolved.",
    },
  },
];

export const DIMENSION_BY_ID: Record<DimensionId, DimensionDefinition> = Object.fromEntries(
  DIMENSIONS.map((d) => [d.id, d]),
) as Record<DimensionId, DimensionDefinition>;

export function dimensionName(id: DimensionId): string {
  return DIMENSION_BY_ID[id]?.name ?? id;
}
