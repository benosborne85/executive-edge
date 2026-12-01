/**
 * Indicative list prices in USD per million tokens, as cached on 2026-11-03.
 * These are estimates for budgeting only. Verify current provider pricing
 * before deployment, and override with AI_INPUT_PRICE_PER_MTOK /
 * AI_OUTPUT_PRICE_PER_MTOK if they differ.
 */
export const PRICES_USD_PER_MTOK: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
  "mock-heuristic-v1": { input: 0, output: 0 },
};

/** Conservative fallback for unknown models so the budget guard errs on the safe side. */
const FALLBACK = { input: 5, output: 25 };

export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
  override?: { input?: number; output?: number },
): number {
  const base = PRICES_USD_PER_MTOK[model] ?? FALLBACK;
  const input = override?.input ?? base.input;
  const output = override?.output ?? base.output;
  return (inputTokens * input + outputTokens * output) / 1_000_000;
}

/** Worst-case cost of one request, used to refuse requests that could overrun the budget. */
export function worstCaseRequestCostUsd(model: string, maxInputTokens: number, maxOutputTokens: number, override?: { input?: number; output?: number }) {
  return estimateCostUsd(model, maxInputTokens, maxOutputTokens, override);
}
