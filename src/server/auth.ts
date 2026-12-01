import { timingSafeEqual } from "node:crypto";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function isLocalHost(hostHeader: string | null): boolean {
  if (!hostHeader) return false;
  const host = hostHeader.startsWith("[") ? hostHeader.slice(0, hostHeader.indexOf("]") + 1) : hostHeader.split(":")[0];
  return LOCAL_HOSTS.has(host.toLowerCase());
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * Access rule for AI endpoints:
 * - If APP_ACCESS_TOKEN is set, every request must present it (x-app-token header).
 * - If it is not set, only requests addressed to localhost are accepted, and
 *   the server is expected to listen on 127.0.0.1 only (see package.json).
 * - On a hosted platform (REQUIRE_ACCESS_TOKEN=true, or VERCEL detected), a
 *   token is mandatory.
 */
export function authorise(
  headers: Headers,
  accessToken: string | undefined,
  requireToken = false,
): { ok: true } | { ok: false; reason: string } {
  if (accessToken) {
    const presented = headers.get("x-app-token") ?? "";
    return presented && safeEqual(presented, accessToken)
      ? { ok: true }
      : { ok: false, reason: "A valid access token is required. Add it in Settings." };
  }
  // The Host header is client-controlled, so this is defence in depth only.
  // The npm scripts bind to 127.0.0.1, and hosted deployments must set a token.
  if (!requireToken && isLocalHost(headers.get("host"))) return { ok: true };
  return {
    ok: false,
    reason: "AI coaching is only available on localhost unless APP_ACCESS_TOKEN is configured on the server.",
  };
}
