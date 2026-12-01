import type { Scenario } from "@/domain/types";
import type { CoachingFeedbackOutput, ComparisonFeedbackOutput } from "../contracts";

export interface ProviderUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface ProviderResult<T> {
  output: T;
  usage: ProviderUsage;
  model: string;
}

/**
 * Provider abstraction. Implementations receive only the scenario and the
 * learner's text: never the full training history, never tools.
 */
export interface CoachProvider {
  readonly name: string;
  readonly model: string;
  evaluate(input: {
    scenario: Scenario;
    attempt: string;
    inputMethod: "text" | "voice";
  }): Promise<ProviderResult<CoachingFeedbackOutput>>;
  compare(input: {
    scenario: Scenario;
    firstAttempt: string;
    secondAttempt: string;
    retryInstruction: string;
    inputMethod: "text" | "voice";
  }): Promise<ProviderResult<ComparisonFeedbackOutput>>;
}

export class InvalidModelOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidModelOutputError";
  }
}

export class ProviderUnavailableError extends Error {
  constructor(
    message: string,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = "ProviderUnavailableError";
  }
}
