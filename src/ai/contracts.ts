import { z } from "zod";
import { DIMENSION_IDS, RATINGS } from "@/domain/types";

/**
 * Shared contract between the browser and the /api/coach route, and between
 * the route and any AI provider. All model output is validated against these
 * schemas before it is stored or rendered.
 */

export const MAX_RESPONSE_CHARS = 4000;

export const RubricAssessmentSchema = z.object({
  dimension: z.enum(DIMENSION_IDS),
  rating: z.enum(RATINGS),
  evidence: z.string().max(400),
});

export const CoachingFeedbackSchema = z.object({
  strength: z.string().min(1).max(500),
  priority_improvement: z.string().min(1).max(500),
  response_evidence: z.string().min(1).max(500),
  retry_instruction: z.string().min(1).max(500),
  example_alternative: z.string().min(1).max(800),
  rubric_assessments: z.array(RubricAssessmentSchema).min(1).max(6),
  assessment_limitations: z.string().min(1).max(400),
});
export type CoachingFeedbackOutput = z.infer<typeof CoachingFeedbackSchema>;

export const ComparisonFeedbackSchema = CoachingFeedbackSchema.extend({
  change_verdict: z.enum(["improved", "mixed", "no_clear_change", "declined"]),
  observed_changes: z.array(z.string().max(400)).max(5),
  remaining_development_area: z.string().min(1).max(500),
  workplace_challenge: z.string().min(1).max(400),
});
export type ComparisonFeedbackOutput = z.infer<typeof ComparisonFeedbackSchema>;

const ResponseText = z
  .string()
  .trim()
  .min(1, "Please enter a response")
  .max(MAX_RESPONSE_CHARS, `Responses are limited to ${MAX_RESPONSE_CHARS} characters`);

export const EvaluateRequestSchema = z.object({
  kind: z.literal("evaluate"),
  /** Client-generated key. Identical keys return the cached result instead of a new AI call. */
  requestId: z.string().min(8).max(100),
  scenarioId: z.string().max(40),
  attempt: ResponseText,
  inputMethod: z.enum(["text", "voice"]).default("text"),
});

export const CompareRequestSchema = z.object({
  kind: z.literal("compare"),
  requestId: z.string().min(8).max(100),
  scenarioId: z.string().max(40),
  firstAttempt: ResponseText,
  secondAttempt: ResponseText,
  retryInstruction: z.string().max(500),
  inputMethod: z.enum(["text", "voice"]).default("text"),
});

export const CoachRequestSchema = z.discriminatedUnion("kind", [EvaluateRequestSchema, CompareRequestSchema]);
export type CoachRequest = z.infer<typeof CoachRequestSchema>;
export type EvaluateRequest = z.infer<typeof EvaluateRequestSchema>;
export type CompareRequest = z.infer<typeof CompareRequestSchema>;

export interface CoachMeta {
  provider: string;
  model: string;
  promptVersion: string;
  rubricVersion: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  cached: boolean;
}

export type CoachResponse =
  | { ok: true; kind: "evaluate"; feedback: CoachingFeedbackOutput; meta: CoachMeta }
  | { ok: true; kind: "compare"; feedback: ComparisonFeedbackOutput; meta: CoachMeta }
  | { ok: false; error: CoachErrorCode; message: string; retryable: boolean };

export type CoachErrorCode =
  | "invalid_request"
  | "unauthorised"
  | "rate_limited"
  | "budget_exceeded"
  | "ai_disabled"
  | "provider_error"
  | "invalid_model_output"
  | "unknown_scenario";
