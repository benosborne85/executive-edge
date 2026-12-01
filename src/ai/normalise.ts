import type { DimensionId, Rating, Scenario } from "@/domain/types";

type AnyFeedback = Record<string, unknown> & {
  rubric_assessments?: { dimension: DimensionId; rating: Rating; evidence: string }[];
  observed_changes?: string[];
};

const LIMITS: Record<string, number> = {
  strength: 500,
  priority_improvement: 500,
  response_evidence: 500,
  retry_instruction: 500,
  example_alternative: 800,
  assessment_limitations: 400,
  remaining_development_area: 500,
  workplace_challenge: 400,
};

function trimTo(value: unknown, max: number): unknown {
  if (typeof value !== "string") return value;
  const t = value.trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/**
 * Makes model output safe to validate: trims over-long strings, keeps only the
 * rubric dimensions this scenario assesses (one entry each), and marks any
 * dimension the model skipped as "N/A" rather than inventing a rating.
 */
export function normaliseFeedback<T extends AnyFeedback>(raw: T, scenario: Scenario): T {
  const out: AnyFeedback = { ...raw };
  for (const [key, max] of Object.entries(LIMITS)) {
    if (key in out) out[key] = trimTo(out[key], max);
  }
  const seen = new Map<DimensionId, { dimension: DimensionId; rating: Rating; evidence: string }>();
  for (const r of raw.rubric_assessments ?? []) {
    if (scenario.dimensions.includes(r.dimension) && !seen.has(r.dimension)) {
      seen.set(r.dimension, { ...r, evidence: String(trimTo(r.evidence ?? "", 400)) });
    }
  }
  out.rubric_assessments = scenario.dimensions.map(
    (d) => seen.get(d) ?? { dimension: d, rating: "N/A" as Rating, evidence: "Not assessed by the coach." },
  );
  if (Array.isArray(raw.observed_changes)) {
    out.observed_changes = raw.observed_changes.slice(0, 5).map((c) => String(trimTo(c, 400)));
  }
  return out as T;
}
