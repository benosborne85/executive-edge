"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { TrainingFlow } from "@/components/TrainingFlow";

function TrainInner() {
  const params = useSearchParams();
  const sessionId = params.get("session") ?? undefined;
  const scenarioId = params.get("scenario") ?? undefined;
  const reason = params.get("reason")?.slice(0, 200) ?? undefined;
  return <TrainingFlow key={sessionId ?? scenarioId} sessionId={sessionId} scenarioId={scenarioId} reason={reason} />;
}

export default function TrainPage() {
  return (
    <Suspense fallback={<p className="text-muted">Preparing your session…</p>}>
      <TrainInner />
    </Suspense>
  );
}
