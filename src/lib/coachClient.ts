import type { CoachRequest, CoachResponse } from "@/ai/contracts";
import { CoachingFeedbackSchema, ComparisonFeedbackSchema } from "@/ai/contracts";
import type { UsageSnapshot } from "@/server/coachService";

/**
 * Browser-side client for /api/coach. The response is validated again here
 * before rendering, and errors are returned as values so the UI never loses
 * the learner's text.
 */
export async function requestCoaching(req: CoachRequest, accessToken: string): Promise<CoachResponse> {
  let res: Response;
  try {
    res = await fetch("/api/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(accessToken ? { "x-app-token": accessToken } : {}) },
      body: JSON.stringify(req),
    });
  } catch {
    return { ok: false, error: "provider_error", message: "You appear to be offline. Your answer is saved; try again or use self-assessment.", retryable: true };
  }
  let body: CoachResponse;
  try {
    body = (await res.json()) as CoachResponse;
  } catch {
    return { ok: false, error: "provider_error", message: "Unexpected response from the server. Your answer is saved.", retryable: true };
  }
  if (body.ok) {
    const schema = body.kind === "compare" ? ComparisonFeedbackSchema : CoachingFeedbackSchema;
    if (!schema.safeParse(body.feedback).success) {
      return { ok: false, error: "invalid_model_output", message: "The coach's response was incomplete. Your answer is saved; try again.", retryable: true };
    }
  }
  return body;
}

export async function fetchUsage(accessToken: string): Promise<UsageSnapshot | null> {
  try {
    const res = await fetch("/api/usage", { headers: accessToken ? { "x-app-token": accessToken } : {} });
    const body = await res.json();
    return body.ok ? (body.usage as UsageSnapshot) : null;
  } catch {
    return null;
  }
}
