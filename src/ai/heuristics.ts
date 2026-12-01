import type { DimensionId, Rating, Scenario } from "@/domain/types";

/**
 * Transparent text heuristics. Used by the mock coach (development, tests and
 * offline demos) and for descriptive response measurements. These measure
 * surface features only and must never be presented as an assessment of
 * leadership ability.
 */

const FILLERS = ["um", "uh", "erm", "er", "like", "you know", "basically", "actually", "literally", "sort of", "kind of", "i mean"];
const HEDGES = ["maybe", "perhaps", "i think", "i guess", "possibly", "hopefully", "sort of", "kind of", "just", "a bit", "might", "i feel like"];
const ANSWER_MARKERS = /\b(yes|no|not|recommend|propose|suggest|need|should|will|on track|behind|decision|approv|going with|asking|mostly|because)\b/i;
const ASK_MARKERS = /(\?|\brecommend|\bapprov|\bdecision|\bneed (you|your)|\bcan i\b|\bi suggest|\bi'?d suggest|\bi propose|\bsign-?off|\bconfirm)/i;
const ACK_MARKERS = /\b(fair|understand|hear|you'?re right|i know|appreciate|good (catch|point)|makes sense|that'?s right|clearly matters)\b/i;
const UNCERTAINTY_MARKERS = /\b(don'?t (yet )?know|not yet|uncertain|confident|between|estimate|range|we'?ll know|roughly|around|about \d|less (sure|certain))\b/i;
const CHALLENGE_MARKERS = /\b(disagree|don'?t think|can'?t|cannot|not achievable|not by|instead|alternative|i'?d suggest|i suggest|not with|i'?m afraid|won'?t)\b/i;
const STRUCTURE_MARKERS = /\b(first|second|third|two (things|risks|reasons)|three (things|risks|reasons)|because|so that|which means|that means|the reason)\b/i;
const BUSINESS_MARKERS = /(£|\$|%|\bcost|\brevenue|\brisk|\bsaving|\bcustomer|\bmargin|\breturn|\bregulat|\bcomplian|\bbenefit|\bvalue|\bprofit|\bbudget)/i;

export interface TextMetrics {
  words: number;
  sentences: string[];
  firstSentence: string;
  lastSentence: string;
  fillerCount: number;
  hedgeCount: number;
  hasNumbers: boolean;
  targetWords: number;
}

function countPhrases(lower: string, phrases: string[]): number {
  let n = 0;
  for (const p of phrases) {
    const re = new RegExp(`\\b${p.replace(/ /g, "\\s+")}\\b`, "g");
    n += (lower.match(re) ?? []).length;
  }
  return n;
}

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function measureText(text: string, responseSeconds = 60): TextMetrics {
  const clean = text.trim();
  const lower = clean.toLowerCase();
  const words = clean ? clean.split(/\s+/).length : 0;
  const sentences = splitSentences(clean);
  return {
    words,
    sentences,
    firstSentence: sentences[0] ?? "",
    lastSentence: sentences[sentences.length - 1] ?? "",
    fillerCount: countPhrases(lower, FILLERS),
    hedgeCount: countPhrases(lower, HEDGES),
    hasNumbers: /\d|£|%/.test(clean),
    // Roughly 140 spoken words per minute.
    targetWords: Math.round((responseSeconds / 60) * 140),
  };
}

/** Descriptive speaking metrics. Not indicators of leadership ability. */
export function speakingMetrics(text: string, durationSeconds: number | null) {
  const m = measureText(text);
  return {
    words: m.words,
    durationSeconds,
    wordsPerMinute: durationSeconds && durationSeconds > 5 ? Math.round((m.words / durationSeconds) * 60) : null,
    fillerCount: m.fillerCount,
  };
}

function clamp(n: number): Rating {
  return String(Math.max(0, Math.min(3, Math.round(n)))) as Rating;
}

export function heuristicRating(dimension: DimensionId, text: string, scenario: Scenario): Rating {
  const m = measureText(text, scenario.responseSeconds);
  if (m.words < 5) return "0";
  const opening = m.sentences.slice(0, 2).join(" ");
  const closing = m.sentences.slice(-2).join(" ");
  switch (dimension) {
    case "directness": {
      if (ANSWER_MARKERS.test(m.firstSentence)) return m.firstSentence.split(/\s+/).length <= 20 ? "3" : "2";
      return ANSWER_MARKERS.test(opening) ? "1" : "0";
    }
    case "concision": {
      const ratio = m.words / Math.max(1, m.targetWords);
      let r = ratio <= 0.9 ? 3 : ratio <= 1.2 ? 2 : ratio <= 1.6 ? 1 : 0;
      if (m.fillerCount >= 3) r -= 1;
      return clamp(r);
    }
    case "clarity": {
      let r = 2;
      if (m.hedgeCount >= 3) r -= 1;
      if (m.fillerCount >= 3) r -= 1;
      if (m.sentences.some((s) => s.split(/\s+/).length > 35)) r -= 1;
      if (m.hedgeCount === 0 && m.sentences.length >= 2 && m.sentences.length <= 6) r += 1;
      return clamp(r);
    }
    case "strategic_relevance":
      return clamp((BUSINESS_MARKERS.test(text) ? 2 : 0) + (m.hasNumbers ? 1 : 0) - (m.words < 15 ? 1 : 0));
    case "structure":
      return clamp(1 + (STRUCTURE_MARKERS.test(text) ? 1 : 0) + (m.sentences.length >= 3 && ANSWER_MARKERS.test(m.firstSentence) ? 1 : 0));
    case "stakeholder_awareness":
      return clamp((ACK_MARKERS.test(text) ? 2 : 1) + (/\byou(r)?\b/i.test(text) ? 1 : 0) - (m.words < 15 ? 1 : 0));
    case "evidence_reasoning":
      return clamp((/\bbecause\b|\bsince\b|\bso\b/i.test(text) ? 1 : 0) + (m.hasNumbers ? 1 : 0) + (/\b(pilot|data|analysis|last (year|quarter|month)|example)\b/i.test(text) ? 1 : 0));
    case "recommendation_quality": {
      if (!ASK_MARKERS.test(text)) return "0";
      const specific = /\b(by|this|next) (week|month|quarter|friday|monday|tomorrow)|\b(today|tomorrow)\b|\d/i.test(closing);
      return ASK_MARKERS.test(closing) ? (specific ? "3" : "2") : "1";
    }
    case "constructive_challenge":
      return clamp((CHALLENGE_MARKERS.test(text) ? 2 : 0) + (/\b(instead|alternative|could we|or we could|i'?d suggest|i suggest)\b/i.test(text) ? 1 : 0));
    case "uncertainty_handling":
      return clamp((UNCERTAINTY_MARKERS.test(text) ? 2 : 1) + (/\b(by|within) (the )?(\d|end|next|friday|thursday)/i.test(text) ? 1 : 0) - (m.hedgeCount >= 4 ? 1 : 0));
  }
}
