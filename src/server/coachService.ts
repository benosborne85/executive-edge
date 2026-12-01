import { SCENARIO_BY_ID } from "@/content/scenarios";
import { RUBRIC_VERSION } from "@/content/rubric";
import { CoachRequestSchema, type CoachResponse } from "@/ai/contracts";
import { PROMPT_VERSION } from "@/ai/prompts";
import { MockCoachProvider } from "@/ai/providers/mock";
import { InvalidModelOutputError, ProviderUnavailableError, type CoachProvider } from "@/ai/providers/types";
import { authorise } from "./auth";
import type { ServerConfig } from "./config";
import { appendLedger, summariseLedger } from "./ledger";
import { estimateCostUsd, worstCaseRequestCostUsd } from "./pricing";
import { checkRateLimit } from "./rateLimit";

/**
 * Framework-independent coaching request handler. The Next.js route is a thin
 * wrapper around this so the full security and budget pipeline is unit-testable.
 *
 * Pipeline: authorise → rate limit → validate → dedupe → budget guard →
 * provider call → validate output → ledger.
 */

export interface HandleResult {
  status: number;
  body: CoachResponse;
  headers?: Record<string, string>;
}

type ProviderFactory = (config: ServerConfig) => Promise<CoachProvider | null>;

export async function defaultProviderFactory(config: ServerConfig): Promise<CoachProvider | null> {
  if (config.AI_PROVIDER === "disabled") return null;
  if (config.AI_PROVIDER === "mock") return new MockCoachProvider();
  if (!config.ANTHROPIC_API_KEY) return null;
  // Imported lazily so the SDK is only loaded when the live provider is used.
  const { AnthropicCoachProvider } = await import("@/ai/providers/anthropic");
  return new AnthropicCoachProvider({
    apiKey: config.ANTHROPIC_API_KEY,
    model: config.ANTHROPIC_MODEL,
    maxOutputTokens: config.AI_MAX_OUTPUT_TOKENS,
    effort: config.ANTHROPIC_EFFORT,
  });
}

// Recent results keyed by requestId, so a double submit or a client retry
// after a lost response does not trigger (or bill) a second AI call.
const RESULT_TTL_MS = 15 * 60_000;
const recent = new Map<string, { at: number; body: CoachResponse }>();
const inFlight = new Map<string, Promise<HandleResult>>();

export function resetCoachCaches() {
  recent.clear();
  inFlight.clear();
}

function fail(status: number, error: Extract<CoachResponse, { ok: false }>["error"], message: string, retryable: boolean, headers?: Record<string, string>): HandleResult {
  return { status, body: { ok: false, error, message, retryable }, headers };
}

/** Rough upper bound on prompt size: system prompt, scenario and rubric text plus the learner's text. */
const PROMPT_OVERHEAD_TOKENS = 2500;

export async function handleCoachRequest(
  rawBody: unknown,
  headers: Headers,
  config: ServerConfig,
  providerFactory: ProviderFactory = defaultProviderFactory,
  now = new Date(),
): Promise<HandleResult> {
  const requireToken = config.REQUIRE_ACCESS_TOKEN === "true" || Boolean(config.VERCEL);
  const auth = authorise(headers, config.APP_ACCESS_TOKEN, requireToken);
  if (!auth.ok) return fail(401, "unauthorised", auth.reason, false);

  const clientKey = headers.get("x-app-token") ? "token" : "local";
  const rl = checkRateLimit(clientKey, config.RATE_LIMIT_PER_MINUTE, now.getTime());
  if (!rl.allowed) {
    return fail(429, "rate_limited", `Too many coaching requests. Try again in ${rl.retryAfterSeconds} seconds.`, true, {
      "Retry-After": String(rl.retryAfterSeconds),
    });
  }

  const parsed = CoachRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return fail(400, "invalid_request", parsed.error.issues[0]?.message ?? "Invalid request", false);
  }
  const req = parsed.data;
  const scenario = SCENARIO_BY_ID[req.scenarioId];
  if (!scenario) return fail(400, "unknown_scenario", "Unknown scenario", false);

  // Duplicate protection.
  const cached = recent.get(req.requestId);
  if (cached && now.getTime() - cached.at < RESULT_TTL_MS) {
    const body = cached.body.ok ? { ...cached.body, meta: { ...cached.body.meta, cached: true } } : cached.body;
    return { status: 200, body: body as CoachResponse };
  }
  const pending = inFlight.get(req.requestId);
  if (pending) return pending;

  const work = (async (): Promise<HandleResult> => {
    const provider = await providerFactory(config);
    if (!provider) {
      return fail(503, "ai_disabled", "AI coaching is not configured on the server. Use self-assessment, or see the README to enable it.", false);
    }

    // Budget guard (server-side, persistent).
    let summary;
    try {
      summary = await summariseLedger(config.USAGE_LEDGER_PATH, now);
    } catch {
      return fail(503, "budget_exceeded", "Usage records are unavailable, so AI coaching is paused to protect your budget.", false);
    }
    if (config.DAILY_REQUEST_LIMIT > 0 && summary.requestsToday >= config.DAILY_REQUEST_LIMIT) {
      return fail(429, "budget_exceeded", "Today's AI request limit has been reached. Self-assessment is still available.", false);
    }
    const priceOverride = { input: config.AI_INPUT_PRICE_PER_MTOK, output: config.AI_OUTPUT_PRICE_PER_MTOK };
    const textChars = req.kind === "evaluate" ? req.attempt.length : req.firstAttempt.length + req.secondAttempt.length;
    const worstCase = worstCaseRequestCostUsd(provider.model, PROMPT_OVERHEAD_TOKENS + Math.ceil(textChars / 3), config.AI_MAX_OUTPUT_TOKENS, priceOverride);
    if (summary.costUsd + worstCase > config.MONTHLY_BUDGET_USD) {
      return fail(429, "budget_exceeded", "This month's AI budget has been reached. Self-assessment is still available.", false);
    }

    const ledgerBase = { at: now.toISOString(), kind: req.kind, provider: provider.name, model: provider.model };
    try {
      const result =
        req.kind === "evaluate"
          ? await provider.evaluate({ scenario, attempt: req.attempt, inputMethod: req.inputMethod })
          : await provider.compare({
              scenario,
              firstAttempt: req.firstAttempt,
              secondAttempt: req.secondAttempt,
              retryInstruction: req.retryInstruction,
              inputMethod: req.inputMethod,
            });
      const cost = estimateCostUsd(result.model, result.usage.inputTokens, result.usage.outputTokens, priceOverride);
      await appendLedger(config.USAGE_LEDGER_PATH, { ...ledgerBase, model: result.model, ...result.usage, costUsd: cost, ok: true });
      const body = {
        ok: true,
        kind: req.kind,
        feedback: result.output,
        meta: {
          provider: provider.name,
          model: result.model,
          promptVersion: provider.name === "mock" ? "mock-v1" : PROMPT_VERSION,
          rubricVersion: RUBRIC_VERSION,
          inputTokens: result.usage.inputTokens,
          outputTokens: result.usage.outputTokens,
          estimatedCostUsd: cost,
          cached: false,
        },
      } as CoachResponse;
      recent.set(req.requestId, { at: now.getTime(), body });
      return { status: 200, body };
    } catch (error) {
      // Record failed calls too: they may still have consumed tokens. We have no
      // token counts for them, so record zero and rely on the worst-case guard.
      await appendLedger(config.USAGE_LEDGER_PATH, { ...ledgerBase, inputTokens: 0, outputTokens: 0, costUsd: 0, ok: false }).catch(() => undefined);
      if (error instanceof InvalidModelOutputError) {
        return fail(502, "invalid_model_output", "The coach's response was incomplete. Your answer is saved; try again.", true);
      }
      if (error instanceof ProviderUnavailableError) {
        return fail(502, "provider_error", `${error.message} Your answer is saved.`, error.retryable);
      }
      // Never leak internal error details to the client.
      console.error("coach: unexpected error", error instanceof Error ? error.name : "unknown");
      return fail(500, "provider_error", "Something went wrong. Your answer is saved; try again.", true);
    }
  })();

  inFlight.set(req.requestId, work);
  try {
    return await work;
  } finally {
    inFlight.delete(req.requestId);
    for (const [k, v] of recent) if (now.getTime() - v.at > RESULT_TTL_MS) recent.delete(k);
  }
}

export async function usageSnapshot(config: ServerConfig, now = new Date()) {
  const summary = await summariseLedger(config.USAGE_LEDGER_PATH, now);
  return {
    provider: config.AI_PROVIDER === "anthropic" && !config.ANTHROPIC_API_KEY ? "unconfigured" : config.AI_PROVIDER,
    model: config.AI_PROVIDER === "anthropic" ? config.ANTHROPIC_MODEL : config.AI_PROVIDER === "mock" ? "mock-heuristic-v1" : null,
    budgetUsd: config.MONTHLY_BUDGET_USD,
    budgetGbp: config.MONTHLY_BUDGET_USD * config.USD_TO_GBP,
    usdToGbp: config.USD_TO_GBP,
    warning: config.MONTHLY_BUDGET_USD > 0 && summary.costUsd >= config.MONTHLY_BUDGET_USD * config.BUDGET_WARNING_RATIO,
    dailyRequestLimit: config.DAILY_REQUEST_LIMIT,
    accessTokenRequired: Boolean(config.APP_ACCESS_TOKEN),
    ...summary,
  };
}
export type UsageSnapshot = Awaited<ReturnType<typeof usageSnapshot>>;
