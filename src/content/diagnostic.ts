import type { PillarId } from "@/domain/types";

/**
 * Starting questionnaire. Self-reported frequency of observable behaviours,
 * two items per pillar, one reverse-scored where it helps reduce
 * agree-with-everything bias. It sets a starting focus, not a measurement.
 */
export const DIAGNOSTIC_VERSION = "diagnostic-v1";

export const FREQUENCY_OPTIONS = ["Rarely", "Sometimes", "Often", "Usually", "Almost always"] as const;

export interface DiagnosticQuestion {
  id: string;
  pillar: PillarId;
  text: string;
  /** If true, "Almost always" is the least effective behaviour. */
  reverse: boolean;
}

export const DIAGNOSTIC_QUESTIONS: DiagnosticQuestion[] = [
  { id: "q1", pillar: "brevity", reverse: false, text: "When a senior leader asks me a question, my first sentence answers it." },
  { id: "q2", pillar: "strategic", reverse: false, text: "I explain technical or operational detail in terms of cost, risk or customer outcomes." },
  { id: "q3", pillar: "composure", reverse: false, text: "When I'm challenged in a meeting, I give a structured answer rather than defending myself." },
  { id: "q4", pillar: "listening", reverse: false, text: "I summarise the other person's concern before I respond to it." },
  { id: "q5", pillar: "gravitas", reverse: false, text: "I state my recommendation and own it, even when it may be unpopular." },
  { id: "q6", pillar: "influence", reverse: false, text: "Before an important conversation, I plan how to frame my case around the other person's priorities." },
  { id: "q7", pillar: "assertiveness", reverse: false, text: "I disagree openly with senior colleagues when I believe they are wrong." },
  { id: "q8", pillar: "storytelling", reverse: false, text: "I use a short story or concrete example to make my point memorable." },
  { id: "q9", pillar: "brevity", reverse: true, text: "I give background and context before I get to my point." },
  { id: "q10", pillar: "strategic", reverse: false, text: "When I need a decision, I make the decision and the trade-offs explicit." },
  { id: "q11", pillar: "composure", reverse: true, text: "When I don't know an answer, I ramble or over-explain." },
  { id: "q12", pillar: "listening", reverse: false, text: "I adjust my message mid-conversation when I notice it isn't landing." },
  { id: "q13", pillar: "gravitas", reverse: true, text: "I soften my position with qualifiers like \"I just think\" or \"maybe\"." },
  { id: "q14", pillar: "influence", reverse: false, text: "I support my case with specific evidence, figures or examples." },
  { id: "q15", pillar: "assertiveness", reverse: true, text: "I agree to deadlines or work I think are unrealistic, to avoid conflict." },
  { id: "q16", pillar: "storytelling", reverse: true, text: "My updates and presentations are lists of facts rather than a clear storyline." },
];
