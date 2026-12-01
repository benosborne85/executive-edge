import type { Pillar, PillarId } from "@/domain/types";

export const PILLARS: Pillar[] = [
  {
    id: "brevity",
    name: "Executive brevity",
    summary: "Say the most important thing first, in as few words as it needs.",
    targetBehaviours: ["Concision", "Prioritisation", "Direct answers", "Clear recommendations"],
    dimensions: ["directness", "concision", "recommendation_quality", "clarity"],
  },
  {
    id: "gravitas",
    name: "Gravitas",
    summary: "Own your position with considered language and appropriate decisiveness.",
    targetBehaviours: ["Clear ownership", "Considered language", "Appropriate decisiveness"],
    dimensions: ["directness", "recommendation_quality", "uncertainty_handling", "clarity"],
  },
  {
    id: "strategic",
    name: "Strategic communication",
    summary: "Connect the detail to business outcomes, trade-offs and the decision required.",
    targetBehaviours: ["Business outcomes", "Trade-offs", "Decision framing"],
    dimensions: ["strategic_relevance", "evidence_reasoning", "recommendation_quality", "structure"],
  },
  {
    id: "composure",
    name: "Composure under pressure",
    summary: "Answer objections and uncertainty with structure rather than defensiveness.",
    targetBehaviours: ["Structured responses to objections", "Handling uncertainty"],
    dimensions: ["structure", "uncertainty_handling", "directness", "stakeholder_awareness"],
  },
  {
    id: "influence",
    name: "Influence and persuasion",
    summary: "Align stakeholders with evidence and an argument framed around their interests.",
    targetBehaviours: ["Stakeholder alignment", "Evidence", "Compelling arguments"],
    dimensions: ["stakeholder_awareness", "evidence_reasoning", "structure", "recommendation_quality"],
  },
  {
    id: "assertiveness",
    name: "Assertiveness",
    summary: "Disagree, set boundaries and challenge constructively without escalating.",
    targetBehaviours: ["Constructive disagreement", "Boundary setting", "Professional challenge"],
    dimensions: ["constructive_challenge", "directness", "stakeholder_awareness", "recommendation_quality"],
  },
  {
    id: "storytelling",
    name: "Storytelling",
    summary: "Use narrative structure to make a message relevant and memorable.",
    targetBehaviours: ["Narrative structure", "Relevance", "Memorable communication"],
    dimensions: ["structure", "clarity", "strategic_relevance", "stakeholder_awareness"],
  },
  {
    id: "listening",
    name: "Listening and adaptability",
    summary: "Show you understood the concern, summarise it, and adjust your response.",
    targetBehaviours: ["Understanding concerns", "Summarising", "Adjusting responses"],
    dimensions: ["stakeholder_awareness", "clarity", "constructive_challenge", "structure"],
  },
];

export const PILLAR_BY_ID: Record<PillarId, Pillar> = Object.fromEntries(
  PILLARS.map((p) => [p.id, p]),
) as Record<PillarId, Pillar>;

export function pillarName(id: PillarId): string {
  return PILLAR_BY_ID[id]?.name ?? id;
}
