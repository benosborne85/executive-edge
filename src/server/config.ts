import { z } from "zod";

/**
 * Server configuration from environment variables. See .env.example.
 * Parsed on each call so tests can override process.env.
 */
const EnvSchema = z.object({
  AI_PROVIDER: z.enum(["mock", "anthropic", "disabled"]).default("mock"),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default("claude-haiku-5-5"),
  ANTHROPIC_EFFORT: z.enum(["low", "medium", "high"]).default("low"),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(1000).max(16000).default(4000),
  /** Price overrides in USD per million tokens. Verify current pricing before deployment. */
  AI_INPUT_PRICE_PER_MTOK: z.coerce.number().min(0).optional(),
  AI_OUTPUT_PRICE_PER_MTOK: z.coerce.number().min(0).optional(),
  MONTHLY_BUDGET_USD: z.coerce.number().min(0).default(6),
  BUDGET_WARNING_RATIO: z.coerce.number().min(0).max(1).default(0.8),
  DAILY_REQUEST_LIMIT: z.coerce.number().int().min(0).default(40),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(6),
  USD_TO_GBP: z.coerce.number().min(0).default(0.79),
  /** Shared secret required when the app is reachable from anywhere other than localhost. */
  APP_ACCESS_TOKEN: z.string().min(16).optional(),
  REQUIRE_ACCESS_TOKEN: z.enum(["true", "false"]).optional(),
  VERCEL: z.string().optional(),
  USAGE_LEDGER_PATH: z.string().default(".data/usage-ledger.json"),
});

export type ServerConfig = z.infer<typeof EnvSchema>;

export function getServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const cleaned = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== undefined && v !== ""));
  return EnvSchema.parse(cleaned);
}
