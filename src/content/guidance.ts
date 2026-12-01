import type { DimensionId, Scenario } from "@/domain/types";

/**
 * Static, pre-authored coaching guidance per rubric dimension. Used by the
 * self-assessment mode (zero API cost) and by the mock coach.
 */
export const DIMENSION_GUIDANCE: Record<DimensionId, { improvement: string; instruction: string; alt: (s: Scenario) => string }> = {
  directness: {
    improvement: "Lead with your answer. The listener has to wait too long to hear your position.",
    instruction: "Make your first sentence the answer or position itself, in under 15 words. Put context after it, or drop it.",
    alt: () => "[Your answer in one sentence]. The main reason is [reason]. [What you need from them].",
  },
  concision: {
    improvement: "Cut to what this stakeholder needs. The response is longer than the moment allows.",
    instruction: "Aim for three sentences: answer, one reason, ask. Remove any sentence that repeats an earlier one.",
    alt: () => "[Answer]. [Single strongest reason, with a figure]. [Specific ask and timing].",
  },
  clarity: {
    improvement: "Make the main message easier to repeat. Hedging and long sentences blur it.",
    instruction: "Replace qualifiers such as 'I think' or 'maybe' with plain statements, and keep each sentence under 20 words.",
    alt: () => "The position is [X]. It matters because [Y]. Next, [Z].",
  },
  strategic_relevance: {
    improvement: "Connect your point to an outcome this stakeholder cares about, such as cost, risk or customers.",
    instruction: "Add one sentence that names the business impact, ideally with a figure or range.",
    alt: (s) => `For the ${s.stakeholderRole}, this matters because it affects [cost / risk / customers] by roughly [figure].`,
  },
  structure: {
    improvement: "Give the response a recognisable shape so it is easy to follow.",
    instruction: "Follow the recommended technique step by step, and signpost it, for example 'two reasons: first... second...'.",
    alt: () => "[Point]. Two reasons: first, [reason]; second, [reason]. So [point restated as an action].",
  },
  stakeholder_awareness: {
    improvement: "Address the stakeholder's underlying concern directly, not just the surface question.",
    instruction: "Open by naming their concern in their terms, in one short sentence, then answer it.",
    alt: (s) => `I understand your priority is to ${s.stakeholderObjective.charAt(0).toLowerCase()}${s.stakeholderObjective.slice(1)} [Then your answer].`,
  },
  evidence_reasoning: {
    improvement: "Support the key claim with a specific reason or piece of evidence.",
    instruction: "Add one concrete data point, example or result after your main claim, and link it with 'because'.",
    alt: () => "[Claim], because [specific evidence, for example a pilot result or figure].",
  },
  recommendation_quality: {
    improvement: "Finish with a clear recommendation or decision request.",
    instruction: "End with one sentence that states exactly what you recommend or need, from whom, and by when.",
    alt: () => "I recommend [action]. Can I have your decision by [date]?",
  },
  constructive_challenge: {
    improvement: "State your disagreement more plainly, and pair it with an alternative.",
    instruction: "Say 'I disagree' or 'that won't work as planned' explicitly, give one reason, then offer a specific alternative.",
    alt: () => "I don't think [X] will work, because [reason]. Instead, could we [alternative]?",
  },
  uncertainty_handling: {
    improvement: "Be explicit about what you know, what you do not, and how you will find out.",
    instruction: "Separate one thing you are confident about from one thing you are not, and say when the uncertainty will be resolved.",
    alt: () => "I'm confident that [known]. I'm less certain about [unknown]; we'll know by [date].",
  },
};
