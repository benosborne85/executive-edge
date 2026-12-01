import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { DIMENSION_IDS, RATINGS, type Scenario } from "@/domain/types";
import {
  CoachingFeedbackSchema,
  ComparisonFeedbackSchema,
  type CoachingFeedbackOutput,
  type ComparisonFeedbackOutput,
} from "../contracts";
import { SYSTEM_PROMPT, buildComparePrompt, buildEvaluatePrompt } from "../prompts";
import { normaliseFeedback } from "../normalise";
import { InvalidModelOutputError, ProviderUnavailableError, type CoachProvider, type ProviderResult } from "./types";

/**
 * Anthropic adapter. Server-side only: the API key never reaches the browser.
 * The model gets no tools and only the scenario plus the learner's text.
 */

// Wire schemas: the shape the model is constrained to. Length limits are
// enforced afterwards by normaliseFeedback + the contract schemas.
const WireRubric = z.object({
  dimension: z.enum(DIMENSION_IDS),
  rating: z.enum(RATINGS),
  evidence: z.string(),
});
const WireEvaluate = z.object({
  strength: z.string(),
  priority_improvement: z.string(),
  response_evidence: z.string(),
  retry_instruction: z.string(),
  example_alternative: z.string(),
  rubric_assessments: z.array(WireRubric),
  assessment_limitations: z.string(),
});
const WireCompare = WireEvaluate.extend({
  change_verdict: z.enum(["improved", "mixed", "no_clear_change", "declined"]),
  observed_changes: z.array(z.string()),
  remaining_development_area: z.string(),
  workplace_challenge: z.string(),
});

export interface AnthropicProviderConfig {
  apiKey: string;
  model: string;
  maxOutputTokens: number;
  effort: "low" | "medium" | "high";
}

export class AnthropicCoachProvider implements CoachProvider {
  readonly name = "anthropic";
  readonly model: string;
  private client: Anthropic;

  constructor(private readonly config: AnthropicProviderConfig) {
    this.model = config.model;
    this.client = new Anthropic({ apiKey: config.apiKey, maxRetries: 1, timeout: 45_000 });
  }

  private async call<T extends z.ZodType>(wire: T, userPrompt: string) {
    try {
      const response = await this.client.messages.parse({
        model: this.config.model,
        max_tokens: this.config.maxOutputTokens,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userPrompt }],
        output_config: { effort: this.config.effort, format: zodOutputFormat(wire) },
      });
      const usage = {
        inputTokens: response.usage.input_tokens ?? 0,
        outputTokens: response.usage.output_tokens ?? 0,
      };
      if (response.stop_reason === "refusal") {
        throw new ProviderUnavailableError("The coaching model declined to assess this response.", false);
      }
      if (response.stop_reason === "max_tokens") {
        throw new InvalidModelOutputError("The coaching response was cut off before it finished.");
      }
      if (response.parsed_output == null) {
        throw new InvalidModelOutputError("The coaching response could not be parsed.");
      }
      return { parsed: response.parsed_output as z.infer<T>, usage, model: response.model ?? this.config.model };
    } catch (error) {
      if (error instanceof InvalidModelOutputError || error instanceof ProviderUnavailableError) throw error;
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
        throw new ProviderUnavailableError("The AI provider rejected the server's API key.", false);
      }
      if (error instanceof Anthropic.RateLimitError) {
        throw new ProviderUnavailableError("The AI provider is rate limiting requests. Try again shortly.", true);
      }
      if (error instanceof Anthropic.BadRequestError) {
        throw new ProviderUnavailableError("The AI provider rejected the request configuration.", false);
      }
      if (error instanceof Anthropic.APIConnectionError || error instanceof Anthropic.InternalServerError) {
        throw new ProviderUnavailableError("The AI provider could not be reached. Try again shortly.", true);
      }
      if (error instanceof Anthropic.APIError) {
        throw new ProviderUnavailableError(`The AI provider returned an error (${error.status ?? "unknown"}).`, true);
      }
      if (error instanceof SyntaxError || error instanceof z.ZodError) {
        throw new InvalidModelOutputError("The coaching response was not valid structured output.");
      }
      throw error;
    }
  }

  async evaluate(input: { scenario: Scenario; attempt: string; inputMethod: "text" | "voice" }): Promise<ProviderResult<CoachingFeedbackOutput>> {
    const { parsed, usage, model } = await this.call(WireEvaluate, buildEvaluatePrompt(input.scenario, input.attempt, input.inputMethod));
    const result = CoachingFeedbackSchema.safeParse(normaliseFeedback(parsed, input.scenario));
    if (!result.success) throw new InvalidModelOutputError("The coaching response failed validation.");
    return { output: result.data, usage, model };
  }

  async compare(input: {
    scenario: Scenario;
    firstAttempt: string;
    secondAttempt: string;
    retryInstruction: string;
    inputMethod: "text" | "voice";
  }): Promise<ProviderResult<ComparisonFeedbackOutput>> {
    const { parsed, usage, model } = await this.call(
      WireCompare,
      buildComparePrompt(input.scenario, input.firstAttempt, input.secondAttempt, input.retryInstruction, input.inputMethod),
    );
    const result = ComparisonFeedbackSchema.safeParse(normaliseFeedback(parsed, input.scenario));
    if (!result.success) throw new InvalidModelOutputError("The comparison response failed validation.");
    return { output: result.data, usage, model };
  }
}
