"use client";

import { useEffect, useState } from "react";
import { PILLARS } from "@/content/pillars";
import type { PillarId, UserProfile } from "@/domain/types";
import { loadProfile, saveProfile } from "@/lib/prefs";
import { Button, Card, Notice, cx } from "./ui";

const STAKEHOLDERS = ["CEO", "CFO", "CIO / CTO", "Chief Risk Officer", "Board", "Business sponsors", "Operational leaders", "Peers", "Your team"];

export function ProfileForm({ submitLabel, onSaved }: { submitLabel: string; onSaved: (p: UserProfile) => void }) {
  const [p, setP] = useState<UserProfile | null>(null);
  useEffect(() => setP(loadProfile()), []);
  if (!p) return null;

  const togglePriority = (id: PillarId) =>
    setP((x) => {
      const has = x!.priorities.includes(id);
      if (!has && x!.priorities.length >= 3) return x;
      return { ...x!, priorities: has ? x!.priorities.filter((y) => y !== id) : [...x!.priorities, id] };
    });
  const toggleStakeholder = (s: string) =>
    setP((x) => ({ ...x!, stakeholders: x!.stakeholders.includes(s) ? x!.stakeholders.filter((y) => y !== s) : [...x!.stakeholders, s] }));

  const field = "w-full rounded-xl border border-line bg-surface p-3 text-[15px]";
  const chip = (on: boolean) => cx("rounded-full border px-3 py-1.5 text-sm", on ? "border-accent bg-accent-soft text-accent" : "border-line text-muted");

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const next = { ...p, onboardedAt: p.onboardedAt ?? new Date().toISOString() };
        saveProfile(next);
        onSaved(next);
      }}
    >
      <Notice>Keep this general. Don&rsquo;t enter confidential or identifiable company information. Everything here stays on this device.</Notice>
      <Card className="space-y-4">
        <div>
          <label htmlFor="role" className="mb-1.5 block text-sm font-medium">
            Professional role
          </label>
          <input id="role" className={field} value={p.role} maxLength={120} placeholder="For example, Head of AI Governance" onChange={(e) => setP({ ...p, role: e.target.value })} />
        </div>
        <div>
          <label htmlFor="context" className="mb-1.5 block text-sm font-medium">
            Industry or functional context
          </label>
          <input id="context" className={field} value={p.context} maxLength={200} placeholder="For example, financial services, technology and transformation" onChange={(e) => setP({ ...p, context: e.target.value })} />
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Typical stakeholders</legend>
          <div className="flex flex-wrap gap-2">
            {STAKEHOLDERS.map((s) => (
              <button type="button" key={s} aria-pressed={p.stakeholders.includes(s)} className={chip(p.stakeholders.includes(s))} onClick={() => toggleStakeholder(s)}>
                {s}
              </button>
            ))}
          </div>
        </fieldset>
      </Card>

      <Card className="space-y-3">
        <fieldset>
          <legend className="text-sm font-medium">Development priorities (up to three)</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {PILLARS.map((pl) => (
              <button
                type="button"
                key={pl.id}
                aria-pressed={p.priorities.includes(pl.id)}
                onClick={() => togglePriority(pl.id)}
                className={cx("rounded-xl border p-3 text-left", p.priorities.includes(pl.id) ? "border-accent bg-accent-soft" : "border-line")}
              >
                <span className="block text-sm font-medium">{pl.name}</span>
                <span className="block text-xs text-muted">{pl.summary}</span>
              </button>
            ))}
          </div>
        </fieldset>
      </Card>

      <Card className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="minutes" className="mb-1.5 block text-sm font-medium">
            Session length
          </label>
          <select id="minutes" className={field} value={p.sessionMinutes} onChange={(e) => setP({ ...p, sessionMinutes: Number(e.target.value) as 5 | 7 | 10 })}>
            <option value={5}>5 minutes</option>
            <option value={7}>7 minutes</option>
            <option value={10}>10 minutes</option>
          </select>
        </div>
        <div>
          <label htmlFor="format" className="mb-1.5 block text-sm font-medium">
            Preferred format
          </label>
          <select id="format" className={field} value={p.preferredFormat} onChange={(e) => setP({ ...p, preferredFormat: e.target.value as "voice" | "text" })}>
            <option value="text">Type</option>
            <option value="voice">Speak</option>
          </select>
        </div>
        <div>
          <label htmlFor="experience" className="mb-1.5 block text-sm font-medium">
            Experience
          </label>
          <select id="experience" className={field} value={p.experience} onChange={(e) => setP({ ...p, experience: e.target.value as UserProfile["experience"] })}>
            <option value="emerging">Emerging leader</option>
            <option value="established">Established manager</option>
            <option value="senior">Senior leader</option>
          </select>
        </div>
      </Card>
      <Button type="submit" className="w-full sm:w-auto">
        {submitLabel}
      </Button>
    </form>
  );
}
