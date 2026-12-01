/**
 * In-memory sliding-window rate limiter keyed by client identifier.
 * Adequate for a single-user, single-instance deployment.
 */
const windows = new Map<string, number[]>();

export function checkRateLimit(key: string, limitPerMinute: number, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
  const windowStart = now - 60_000;
  const hits = (windows.get(key) ?? []).filter((t) => t > windowStart);
  if (hits.length >= limitPerMinute) {
    windows.set(key, hits);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((hits[0] + 60_000 - now) / 1000)) };
  }
  hits.push(now);
  windows.set(key, hits);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimits() {
  windows.clear();
}
