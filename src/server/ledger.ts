import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Persistent server-side usage ledger for budget enforcement. Stores token
 * counts and estimated cost only: never transcripts or scenario text.
 *
 * Single-process, file-backed, suitable for local or single-instance use.
 * A multi-instance deployment needs a shared store (see docs/ARCHITECTURE.md).
 */

export interface LedgerEntry {
  at: string;
  kind: "evaluate" | "compare";
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  ok: boolean;
}

export interface UsageSummary {
  month: string;
  requests: number;
  successfulRequests: number;
  requestsToday: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

let chain: Promise<unknown> = Promise.resolve();
function serialise<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => undefined);
  return next;
}

async function readAll(file: string): Promise<LedgerEntry[]> {
  try {
    const raw = await fs.readFile(file, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LedgerEntry[]) : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    // A corrupt ledger must not silently reset the budget to zero.
    throw new Error("Usage ledger could not be read");
  }
}

export function monthKey(date: Date): string {
  return date.toISOString().slice(0, 7);
}

export async function appendLedger(file: string, entry: LedgerEntry): Promise<void> {
  await serialise(async () => {
    const entries = await readAll(file);
    entries.push(entry);
    // Keep roughly 13 months of entries.
    const cutoff = new Date();
    cutoff.setUTCMonth(cutoff.getUTCMonth() - 13);
    const kept = entries.filter((e) => new Date(e.at) >= cutoff);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(kept), { encoding: "utf8", mode: 0o600 });
    await fs.rename(tmp, file);
  });
}

export async function summariseLedger(file: string, now = new Date()): Promise<UsageSummary> {
  return serialise(async () => {
    const entries = await readAll(file);
    const month = monthKey(now);
    const today = now.toISOString().slice(0, 10);
    const inMonth = entries.filter((e) => e.at.startsWith(month));
    return {
      month,
      requests: inMonth.length,
      successfulRequests: inMonth.filter((e) => e.ok).length,
      requestsToday: entries.filter((e) => e.at.startsWith(today)).length,
      inputTokens: inMonth.reduce((s, e) => s + e.inputTokens, 0),
      outputTokens: inMonth.reduce((s, e) => s + e.outputTokens, 0),
      costUsd: inMonth.reduce((s, e) => s + e.costUsd, 0),
    };
  });
}
