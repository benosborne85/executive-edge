"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AppSettings } from "@/domain/types";
import { clearAll, exportAll, purgeTranscriptsOlderThan } from "@/lib/db";
import { clearAllPrefs, loadProfile, loadSettings, saveSettings } from "@/lib/prefs";
import { fetchUsage } from "@/lib/coachClient";
import type { UsageSnapshot } from "@/server/coachService";
import { useTrainingData } from "@/lib/useTrainingData";
import { ProfileForm } from "@/components/ProfileForm";
import { Button, Card, Eyebrow, Notice, PageHeader } from "@/components/ui";

function Toggle({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="text-sm">
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-muted">{hint}</span>}
      </label>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 accent-[var(--accent)]" />
    </div>
  );
}

export default function SettingsPage() {
  const data = useTrainingData();
  const [s, setS] = useState<AppSettings | null>(null);
  const [usage, setUsage] = useState<UsageSnapshot | null | "error">(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => setS(loadSettings()), []);
  useEffect(() => {
    if (!s) return;
    fetchUsage(s.accessToken).then((u) => setUsage(u ?? "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s?.accessToken]);

  if (!s) return null;
  const update = (patch: Partial<AppSettings>) => {
    const next = { ...s, ...patch };
    setS(next);
    saveSettings(next);
    if ("reducedMotion" in patch) document.documentElement.dataset.reducedMotion = String(next.reducedMotion);
  };

  const field = "w-full rounded-xl border border-line bg-surface p-3 text-[15px]";
  const localCost = data.aiUsage.reduce((sum, r) => sum + r.estimatedCostUsd, 0);
  const completed = data.sessions.filter((x) => x.completedAt).length;

  async function doExport() {
    const payload = { exportedAt: new Date().toISOString(), app: "executive-edge", profile: loadProfile(), settings: { ...loadSettings(), accessToken: "(omitted)" }, records: await exportAll() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `executive-edge-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus("Export downloaded.");
  }

  async function doDelete() {
    await clearAll();
    clearAllPrefs();
    setConfirmDelete(false);
    setS(loadSettings());
    data.reload();
    setStatus("All training data and preferences on this device have been deleted.");
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" />
      {status && (
        <Notice role="status">
          {status}
        </Notice>
      )}

      <section aria-labelledby="h-context" className="space-y-3">
        <h2 id="h-context" className="font-serif text-xl">
          Professional context and priorities
        </h2>
        <p className="text-sm text-muted">
          <Link href="/diagnostic" className="text-accent underline underline-offset-2">
            Retake the starting questionnaire
          </Link>{" "}
          to refresh your focus areas and recommended learning path.
        </p>
        <ProfileForm submitLabel="Save context" onSaved={() => setProfileSaved(true)} />
        {profileSaved && (
          <p role="status" className="text-sm text-good">
            Saved.
          </p>
        )}
      </section>

      <section aria-labelledby="h-session" className="space-y-3">
        <h2 id="h-session" className="font-serif text-xl">
          Session preferences
        </h2>
        <Card className="space-y-4">
          <Toggle id="timer" label="Show response timer" hint="The timer is a guide only. Going over is never penalised." checked={s.timerEnabled} onChange={(v) => update({ timerEnabled: v })} />
          <div>
            <label htmlFor="mult" className="mb-1.5 block text-sm font-medium">
              Response time
            </label>
            <select id="mult" className={field} value={s.timeMultiplier} onChange={(e) => update({ timeMultiplier: Number(e.target.value) })}>
              <option value={1}>Standard</option>
              <option value={1.5}>Extended (1.5×)</option>
              <option value={2}>Double (2×)</option>
              <option value={3}>Triple (3×)</option>
            </select>
          </div>
          <Toggle id="motion" label="Reduce motion" hint="Also follows your device setting." checked={s.reducedMotion} onChange={(v) => update({ reducedMotion: v })} />
        </Card>
      </section>

      <section aria-labelledby="h-ai" className="space-y-3">
        <h2 id="h-ai" className="font-serif text-xl">
          Coaching and AI
        </h2>
        <Card className="space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Coaching mode</legend>
            {(
              [
                ["ai", "AI coaching", "Your typed or transcribed answer and the scenario are sent to the server's AI provider. Audio is never sent."],
                ["self", "Self-assessment", "Rate yourself against the same rubric with pre-written guidance. Nothing leaves this device and there is no cost."],
              ] as const
            ).map(([v, label, hint]) => (
              <label key={v} className="mb-2 flex gap-3 rounded-xl border border-line p-3 text-sm">
                <input type="radio" name="mode" checked={s.coachingMode === v} onChange={() => update({ coachingMode: v })} className="mt-1" />
                <span>
                  <span className="font-medium">{label}</span>
                  <span className="block text-muted">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor="token" className="mb-1.5 block text-sm font-medium">
              Access token
            </label>
            <input id="token" type="password" autoComplete="off" className={field} value={s.accessToken} onChange={(e) => update({ accessToken: e.target.value.trim() })} placeholder="Only needed for a hosted deployment" />
            <p className="mt-1 text-xs text-muted">Must match APP_ACCESS_TOKEN on the server. Stored on this device only.</p>
          </div>
          <div className="rounded-xl bg-surface-2 p-3 text-sm">
            <Eyebrow>Server status</Eyebrow>
            {usage === null ? (
              <p className="mt-1 text-muted">Checking…</p>
            ) : usage === "error" ? (
              <p className="mt-1 text-muted">Unavailable. The server may require an access token, or you may be offline.</p>
            ) : (
              <p className="mt-1">
                Provider: <span className="font-medium">{usage.provider}</span>
                {usage.model ? ` (${usage.model})` : ""}
                {usage.provider === "mock" && <span className="block text-muted">Mock coach: offline heuristics for development. Configure Anthropic in .env.local for real coaching.</span>}
                {usage.provider === "unconfigured" && <span className="block text-muted">The server has no Anthropic API key configured.</span>}
              </p>
            )}
          </div>
        </Card>
      </section>

      <section aria-labelledby="h-usage" className="space-y-3">
        <h2 id="h-usage" className="font-serif text-xl">
          Usage and estimated cost
        </h2>
        <Card className="space-y-2 text-sm">
          {usage && usage !== "error" && (
            <>
              <p>
                This month ({usage.month}): <span className="font-medium">{usage.successfulRequests}</span> coaching requests, about{" "}
                <span className="font-medium">
                  £{(usage.costUsd * usage.usdToGbp).toFixed(3)} (${usage.costUsd.toFixed(3)})
                </span>{" "}
                of a £{usage.budgetGbp.toFixed(2)} budget.
              </p>
              <p className="text-muted">
                Daily limit {usage.dailyRequestLimit || "none"} requests; {usage.requestsToday} used today.
              </p>
              {usage.warning && <Notice tone="warn">You have used most of this month&rsquo;s AI budget. Self-assessment is always free.</Notice>}
            </>
          )}
          <p className="text-muted">
            On this device: {data.aiUsage.length} AI requests across {completed} completed sessions, about ${localCost.toFixed(4)}
            {completed ? `, roughly $${(localCost / completed).toFixed(4)} per session` : ""}.
          </p>
          <p className="text-xs text-muted">Estimates from token counts and indicative list prices. Check your provider console for actual charges.</p>
        </Card>
      </section>

      <section aria-labelledby="h-privacy" className="space-y-3">
        <h2 id="h-privacy" className="font-serif text-xl">
          Privacy and data
        </h2>
        <Card className="space-y-4">
          <Toggle
            id="speech"
            label="Browser speech transcription"
            hint="Uses your browser's speech service. In some browsers (for example Chrome) audio is processed by an external service. Off by default."
            checked={s.speechRecognitionEnabled}
            onChange={(v) => update({ speechRecognitionEnabled: v, speechDisclosureAccepted: v ? true : s.speechDisclosureAccepted })}
          />
          <div>
            <label htmlFor="ret" className="mb-1.5 block text-sm font-medium">
              Keep response transcripts for
            </label>
            <select
              id="ret"
              className={field}
              value={s.transcriptRetentionDays}
              onChange={async (e) => {
                const days = Number(e.target.value);
                update({ transcriptRetentionDays: days });
                if (days > 0) {
                  const n = await purgeTranscriptsOlderThan(days);
                  setStatus(n ? `Removed ${n} older transcript${n === 1 ? "" : "s"}. Ratings were kept.` : "Retention updated.");
                }
              }}
            >
              <option value={0}>Until I delete them</option>
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
            </select>
            <p className="mt-1 text-xs text-muted">Older transcripts and quoted evidence are removed; ratings and history are kept. Audio recordings are never stored.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={doExport}>
              Export my data (JSON)
            </Button>
            {!confirmDelete ? (
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                Delete all my data
              </Button>
            ) : (
              <div className="w-full space-y-2 rounded-xl border border-bad/40 p-3" role="group" aria-label="Confirm deletion">
                <p className="text-sm">This permanently deletes all sessions, ratings, reflections and preferences on this device. It cannot be undone.</p>
                <div className="flex gap-3">
                  <Button variant="danger" onClick={doDelete}>
                    Yes, delete everything
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
          <p className="text-xs text-muted">The server keeps only a usage ledger of token counts and costs for budget enforcement. It never stores your responses.</p>
        </Card>
      </section>
    </div>
  );
}
