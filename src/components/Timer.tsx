"use client";

import { useEffect, useState } from "react";
import { cx } from "./ui";

/**
 * Soft response timer. It never blocks submission and starts only when the
 * learner starts responding, so preparation time is never penalised.
 */
export function Timer({ seconds, running, onElapsed }: { seconds: number; running: boolean; onElapsed?: (s: number) => void }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!running) return;
    const started = Date.now() - elapsed * 1000;
    const id = window.setInterval(() => {
      const e = Math.floor((Date.now() - started) / 1000);
      setElapsed(e);
      onElapsed?.(e);
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const remaining = seconds - elapsed;
  const over = remaining < 0;
  const mm = Math.floor(Math.abs(remaining) / 60);
  const ss = String(Math.abs(remaining) % 60).padStart(2, "0");
  const pct = Math.min(100, (elapsed / seconds) * 100);
  return (
    <div className="w-full">
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-muted">{running || elapsed ? (over ? "Over target" : "Remaining") : `Target ${seconds}s · starts when you begin`}</span>
        <span className={cx("font-mono tabular-nums", over ? "text-warn" : "text-ink")} aria-live="off">
          {over ? "+" : ""}
          {mm}:{ss}
        </span>
      </div>
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <div className={cx("h-full transition-[width] duration-300", over ? "bg-warn" : "bg-accent")} style={{ width: `${pct}%` }} />
      </div>
      {over && <p className="mt-1 text-xs text-muted">Finish your thought. There is no penalty for going over.</p>}
    </div>
  );
}
