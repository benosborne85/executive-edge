import { NextResponse } from "next/server";
import { getServerConfig } from "@/server/config";
import { handleCoachRequest } from "@/server/coachService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 20_000;

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: "invalid_request", message: "Request too large", retryable: false }, { status: 413 });
  }
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) throw new Error("too large");
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_request", message: "Invalid JSON body", retryable: false }, { status: 400 });
  }
  const result = await handleCoachRequest(body, request.headers, getServerConfig());
  return NextResponse.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store", ...result.headers } });
}
