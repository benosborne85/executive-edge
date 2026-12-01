import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { getServerConfig } from "@/server/config";
import { handleCoachRequest, resetCoachCaches } from "@/server/coachService";
import { resetRateLimits } from "@/server/rateLimit";
import { MockCoachProvider } from "@/ai/providers/mock";
import { InvalidModelOutputError, ProviderUnavailableError, type CoachProvider } from "@/ai/providers/types";
import { authorise } from "@/server/auth";

let dir: string;
const local = () => new Headers({ host: "localhost:3000" });

function config(extra: Record<string, string> = {}) {
  return getServerConfig({ AI_PROVIDER: "mock", USAGE_LEDGER_PATH: path.join(dir, "ledger.json"), RATE_LIMIT_PER_MINUTE: "100", ...extra } as unknown as NodeJS.ProcessEnv);
}
const evalReq = (id = "req-00000001", attempt = "We should pause the launch. Testing found two defects. I need your decision by Friday.") => ({
  kind: "evaluate",
  requestId: id,
  scenarioId: "brevity-01",
  attempt,
});

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "ee-"));
  resetCoachCaches();
  resetRateLimits();
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("handleCoachRequest", () => {
  it("returns validated mock feedback and records usage without transcripts", async () => {
    const res = await handleCoachRequest(evalReq(), local(), config());
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    const ledger = readFileSync(path.join(dir, "ledger.json"), "utf8");
    expect(ledger).not.toContain("pause the launch");
    expect(JSON.parse(ledger)).toHaveLength(1);
  });

  it("rejects invalid and oversized requests", async () => {
    expect((await handleCoachRequest({ kind: "evaluate" }, local(), config())).status).toBe(400);
    expect((await handleCoachRequest(evalReq("req-00000002", "x".repeat(5000)), local(), config())).status).toBe(400);
    expect((await handleCoachRequest({ ...evalReq(), scenarioId: "nope-01" }, local(), config())).status).toBe(400);
  });

  it("deduplicates repeated request ids without a second provider call", async () => {
    let calls = 0;
    const factory = async () => {
      const p = new MockCoachProvider();
      const orig = p.evaluate.bind(p);
      p.evaluate = async (i) => {
        calls++;
        return orig(i);
      };
      return p;
    };
    const [a, b] = await Promise.all([handleCoachRequest(evalReq(), local(), config(), factory), handleCoachRequest(evalReq(), local(), config(), factory)]);
    const c = await handleCoachRequest(evalReq(), local(), config(), factory);
    expect(calls).toBe(1);
    expect(a.body.ok && b.body.ok && c.body.ok).toBe(true);
    if (c.body.ok) expect(c.body.meta.cached).toBe(true);
  });

  it("requires a token for non-local hosts and when a token is configured", async () => {
    const remote = new Headers({ host: "edge.example.com" });
    expect((await handleCoachRequest(evalReq(), remote, config())).status).toBe(401);
    const token = "a-very-long-secret-token";
    expect((await handleCoachRequest(evalReq(), local(), config({ APP_ACCESS_TOKEN: token }))).status).toBe(401);
    const ok = await handleCoachRequest(evalReq("req-00000003"), new Headers({ host: "edge.example.com", "x-app-token": token }), config({ APP_ACCESS_TOKEN: token }));
    expect(ok.status).toBe(200);
  });

  it("requires a token on hosted platforms even for localhost host headers", () => {
    expect(authorise(local(), undefined, true).ok).toBe(false);
  });

  it("enforces the per-minute rate limit", async () => {
    const cfg = config({ RATE_LIMIT_PER_MINUTE: "2" });
    await handleCoachRequest(evalReq("req-0000000a"), local(), cfg);
    await handleCoachRequest(evalReq("req-0000000b"), local(), cfg);
    const third = await handleCoachRequest(evalReq("req-0000000c"), local(), cfg);
    expect(third.status).toBe(429);
    expect(third.headers?.["Retry-After"]).toBeDefined();
  });

  it("enforces the daily request limit from the persistent ledger", async () => {
    const cfg = config({ DAILY_REQUEST_LIMIT: "1" });
    expect((await handleCoachRequest(evalReq("req-0000001a"), local(), cfg)).status).toBe(200);
    const res = await handleCoachRequest(evalReq("req-0000001b"), local(), cfg);
    expect(res.status).toBe(429);
    if (!res.body.ok) expect(res.body.error).toBe("budget_exceeded");
  });

  it("refuses requests that could exceed the monthly budget", async () => {
    const now = new Date();
    writeFileSync(
      path.join(dir, "ledger.json"),
      JSON.stringify([{ at: now.toISOString(), kind: "evaluate", provider: "anthropic", model: "x", inputTokens: 0, outputTokens: 0, costUsd: 5.999, ok: true }]),
    );
    const factory = async (): Promise<CoachProvider> => Object.assign(new MockCoachProvider(), { model: "claude-haiku-5-5" });
    const res = await handleCoachRequest(evalReq(), local(), config({ MONTHLY_BUDGET_USD: "6" }), factory);
    expect(res.status).toBe(429);
  });

  it("pauses AI rather than resetting the budget when the ledger is corrupt", async () => {
    writeFileSync(path.join(dir, "ledger.json"), "{not json");
    const res = await handleCoachRequest(evalReq(), local(), config());
    expect(res.status).toBe(503);
  });

  it("returns a retryable error for invalid model output and a safe message for provider failures", async () => {
    const bad = async (): Promise<CoachProvider> => ({
      name: "x",
      model: "claude-haiku-5-5",
      evaluate: async () => {
        throw new InvalidModelOutputError("bad");
      },
      compare: async () => {
        throw new ProviderUnavailableError("down", true);
      },
    });
    const a = await handleCoachRequest(evalReq(), local(), config(), bad);
    expect(a.status).toBe(502);
    expect(a.body.ok === false && a.body.retryable).toBe(true);
    const boom = async (): Promise<CoachProvider> => ({
      name: "x",
      model: "m",
      evaluate: async () => {
        throw new Error("secret internal detail sk-ant-123");
      },
      compare: async () => {
        throw new Error("x");
      },
    });
    const b = await handleCoachRequest(evalReq("req-00000009"), local(), config(), boom);
    expect(JSON.stringify(b.body)).not.toContain("sk-ant");
  });

  it("reports ai_disabled when no provider is configured", async () => {
    const res = await handleCoachRequest(evalReq(), local(), config({ AI_PROVIDER: "anthropic" }));
    expect(res.status).toBe(503);
    if (!res.body.ok) expect(res.body.error).toBe("ai_disabled");
  });
});
