import { describe, expect, it } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { AnthropicCoachProvider } from "@/ai/providers/anthropic";
import { InvalidModelOutputError, ProviderUnavailableError } from "@/ai/providers/types";
import { SCENARIO_BY_ID } from "@/content/scenarios";
import { SYSTEM_PROMPT } from "@/ai/prompts";

const scenario = SCENARIO_BY_ID["brevity-01"];

function provider(parse: (args: Record<string, unknown>) => Promise<unknown>) {
  const p = new AnthropicCoachProvider({ apiKey: "test-key", model: "claude-haiku-5-5", maxOutputTokens: 4000, effort: "low" });
  (p as unknown as { client: { messages: { parse: typeof parse } } }).client = { messages: { parse } };
  return p;
}

const good = {
  strength: "Clear status.",
  priority_improvement: "Name the ask.",
  response_evidence: 'You said "on track".',
  retry_instruction: "End with what you need from her.",
  example_alternative: "On track. I need a note from you to [teams].",
  rubric_assessments: [{ dimension: "directness", rating: "3", evidence: "First sentence." }],
  assessment_limitations: "Text only.",
};

describe("AnthropicCoachProvider", () => {
  it("sends a tool-free, minimal request and validates the parsed output", async () => {
    let captured: Record<string, unknown> = {};
    const p = provider(async (args) => {
      captured = args;
      return { stop_reason: "end_turn", parsed_output: good, usage: { input_tokens: 1200, output_tokens: 300 }, model: "claude-haiku-5-5" };
    });
    const res = await p.evaluate({ scenario, attempt: "On track.", inputMethod: "text" });
    expect(captured.model).toBe("claude-haiku-5-5");
    expect(captured.system).toBe(SYSTEM_PROMPT);
    expect(captured.tools).toBeUndefined();
    expect((captured.messages as unknown[]).length).toBe(1);
    expect(res.usage).toEqual({ inputTokens: 1200, outputTokens: 300 });
    // Missing dimensions are filled with N/A rather than invented.
    expect(res.output.rubric_assessments.map((r) => r.dimension)).toEqual(scenario.dimensions);
    expect(res.output.rubric_assessments.find((r) => r.dimension === "concision")?.rating).toBe("N/A");
  });

  it("handles refusals, truncation and unparseable output", async () => {
    await expect(provider(async () => ({ stop_reason: "refusal", parsed_output: null, usage: {} })).evaluate({ scenario, attempt: "x", inputMethod: "text" })).rejects.toBeInstanceOf(ProviderUnavailableError);
    await expect(provider(async () => ({ stop_reason: "max_tokens", parsed_output: null, usage: {} })).evaluate({ scenario, attempt: "x", inputMethod: "text" })).rejects.toBeInstanceOf(InvalidModelOutputError);
    await expect(provider(async () => ({ stop_reason: "end_turn", parsed_output: null, usage: {} })).evaluate({ scenario, attempt: "x", inputMethod: "text" })).rejects.toBeInstanceOf(InvalidModelOutputError);
  });

  it("maps SDK errors to safe, typed provider errors", async () => {
    const rate = new Anthropic.RateLimitError(429, undefined, "rate", new Headers());
    const err = await provider(async () => {
      throw rate;
    })
      .evaluate({ scenario, attempt: "x", inputMethod: "text" })
      .catch((e) => e);
    expect(err).toBeInstanceOf(ProviderUnavailableError);
    expect(err.retryable).toBe(true);
    const auth = new Anthropic.AuthenticationError(401, undefined, "bad key", new Headers());
    const err2 = await provider(async () => {
      throw auth;
    })
      .evaluate({ scenario, attempt: "x", inputMethod: "text" })
      .catch((e) => e);
    expect(err2.retryable).toBe(false);
    expect(err2.message).not.toContain("test-key");
  });
});
