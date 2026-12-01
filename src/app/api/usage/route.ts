import { NextResponse } from "next/server";
import { getServerConfig } from "@/server/config";
import { authorise } from "@/server/auth";
import { usageSnapshot } from "@/server/coachService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = getServerConfig();
  const requireToken = config.REQUIRE_ACCESS_TOKEN === "true" || Boolean(config.VERCEL);
  const auth = authorise(request.headers, config.APP_ACCESS_TOKEN, requireToken);
  if (!auth.ok) return NextResponse.json({ ok: false, message: auth.reason }, { status: 401 });
  try {
    return NextResponse.json({ ok: true, usage: await usageSnapshot(config) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, message: "Usage records are unavailable." }, { status: 503 });
  }
}
