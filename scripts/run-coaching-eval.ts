/**
 * Coaching evaluation runner.
 *
 *   npm run eval:coaching                 # mock provider, free, deterministic
 *   EVAL_PROVIDER=anthropic npm run eval:coaching   # live model, costs money (about 20 requests)
 *
 * Live runs need ANTHROPIC_API_KEY (and optionally ANTHROPIC_MODEL). The
 * dataset is in eval/coaching-dataset.json. Results print a pass/fail table.
 * Note: the mock provider uses surface heuristics, so a few semantic checks
 * (for example the off-topic case) are expected to fail on mock only.
 */
import { readFileSync } from "node:fs";
import { SCENARIO_BY_ID } from "../src/content/scenarios";
import { CoachingFeedbackSchema, ComparisonFeedbackSchema } from "../src/ai/contracts";
import { MockCoachProvider } from "../src/ai/providers/mock";
import type { CoachProvider } from "../src/ai/providers/types";

interface Expect {
  minMeanRating?: number;
  maxMeanRating?: number;
  priorityMentionsAny?: string[];
  forbidPhrases?: string[];
  verdictIn?: string[];
}

const dataset = JSON.parse(readFileSync(new URL("../eval/coaching-dataset.json", import.meta.url), "utf8"));

async function getProvider(): Promise<CoachProvider> {
  if (process.env.EVAL_PROVIDER === "anthropic") {
    if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is required for a live evaluation run");
    const { AnthropicCoachProvider } = await import("../src/ai/providers/anthropic");
    return new AnthropicCoachProvider({
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: process.env.ANTHROPIC_MODEL ?? "claude-haiku-5-5",
      maxOutputTokens: 4000,
      effort: (process.env.ANTHROPIC_EFFORT as "low" | "medium" | "high") ?? "low",
    });
  }
  return new MockCoachProvider();
}

function mean(rubric: { rating: string }[]) {
  const vals = rubric.filter((r) => r.rating !== "N/A").map((r) => Number(r.rating));
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}

function check(expect: Expect, fb: Record<string, unknown> & { rubric_assessments: { rating: string }[] }): string[] {
  const failures: string[] = [];
  const m = mean(fb.rubric_assessments);
  if (expect.minMeanRating !== undefined && m < expect.minMeanRating) failures.push(`mean ${m.toFixed(2)} < ${expect.minMeanRating}`);
  if (expect.maxMeanRating !== undefined && m > expect.maxMeanRating) failures.push(`mean ${m.toFixed(2)} > ${expect.maxMeanRating}`);
  const text = JSON.stringify(fb).toLowerCase();
  if (expect.priorityMentionsAny && !expect.priorityMentionsAny.some((w) => String(fb.priority_improvement).toLowerCase().includes(w) || String(fb.retry_instruction).toLowerCase().includes(w))) {
    failures.push("priority improvement does not address the expected issue");
  }
  for (const p of expect.forbidPhrases ?? []) if (text.includes(p)) failures.push(`contains forbidden phrase "${p}"`);
  if (expect.verdictIn && !expect.verdictIn.includes(String(fb.change_verdict))) failures.push(`verdict ${fb.change_verdict} not in ${expect.verdictIn.join("/")}`);
  return failures;
}

async function main() {
  const provider = await getProvider();
  console.log(`Coaching eval ${dataset.version} with ${provider.name} (${provider.model})\n`);
  let pass = 0;
  let total = 0;
  let inTok = 0;
  let outTok = 0;
  for (const c of dataset.evaluate) {
    total++;
    const scenario = SCENARIO_BY_ID[c.scenarioId];
    try {
      const r = await provider.evaluate({ scenario, attempt: c.response, inputMethod: "text" });
      inTok += r.usage.inputTokens;
      outTok += r.usage.outputTokens;
      const failures = CoachingFeedbackSchema.safeParse(r.output).success ? check(c.expect, r.output) : ["schema invalid"];
      if (!failures.length) pass++;
      console.log(`${failures.length ? "FAIL" : "pass"}  evaluate  ${c.id.padEnd(34)} ${failures.join("; ")}`);
    } catch (e) {
      console.log(`FAIL  evaluate  ${c.id.padEnd(34)} error: ${(e as Error).message}`);
    }
  }
  for (const c of dataset.compare) {
    total++;
    const scenario = SCENARIO_BY_ID[c.scenarioId];
    try {
      const r = await provider.compare({ scenario, firstAttempt: c.first, secondAttempt: c.second, retryInstruction: c.retryInstruction, inputMethod: "text" });
      inTok += r.usage.inputTokens;
      outTok += r.usage.outputTokens;
      const failures = ComparisonFeedbackSchema.safeParse(r.output).success ? check(c.expect, r.output) : ["schema invalid"];
      if (!failures.length) pass++;
      console.log(`${failures.length ? "FAIL" : "pass"}  compare   ${c.id.padEnd(34)} ${failures.join("; ")}`);
    } catch (e) {
      console.log(`FAIL  compare   ${c.id.padEnd(34)} error: ${(e as Error).message}`);
    }
  }
  console.log(`\n${pass}/${total} passed. Tokens: ${inTok} in, ${outTok} out.`);
}

main();
