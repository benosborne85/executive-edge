"use client";

import Link from "next/link";
import { useState } from "react";
import { PILLARS, pillarName } from "@/content/pillars";
import { SCENARIOS } from "@/content/scenarios";
import { TECHNIQUES, TECHNIQUE_BY_ID } from "@/content/techniques";
import type { PillarId } from "@/domain/types";
import { newId, putReflection } from "@/lib/db";
import { useTrainingData } from "@/lib/useTrainingData";
import { Button, Card, Eyebrow, Notice, PageHeader, Tag, cx } from "@/components/ui";

export default function PractisePage() {
  const [tab, setTab] = useState<"scenarios" | "techniques" | "reflect">("scenarios");
  const [pillar, setPillar] = useState<PillarId>("brevity");

  return (
    <div className="space-y-5">
      <PageHeader title="Practise" subtitle="Choose a specific scenario, review techniques, or reflect on a real conversation." />
      <div role="tablist" aria-label="Practise sections" className="inline-flex rounded-xl border border-line bg-surface p-1 text-sm">
        {(
          [
            ["scenarios", "Scenarios"],
            ["techniques", "Techniques"],
            ["reflect", "Workplace reflection"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)} className={cx("rounded-lg px-3 py-1.5", tab === id ? "bg-accent-soft text-accent" : "text-muted")}>
            {label}
          </button>
        ))}
      </div>

      {tab === "scenarios" && (
        <>
          <label htmlFor="pillar" className="sr-only">
            Development pillar
          </label>
          <select id="pillar" value={pillar} onChange={(e) => setPillar(e.target.value as PillarId)} className="w-full rounded-xl border border-line bg-surface p-3 sm:w-auto">
            {PILLARS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <ul className="space-y-3">
            {SCENARIOS.filter((s) => s.pillar === pillar).map((s) => (
              <li key={s.id}>
                <Link href={`/train?${new URLSearchParams({ scenario: s.id, reason: "Chosen from the scenario library.", bucket: "manual" })}`} className="block rounded-2xl border border-line bg-surface p-4 hover:border-accent/50">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag>{s.difficulty}</Tag>
                    <Tag>{s.stakeholderRole}</Tag>
                  </div>
                  <p className="mt-2 font-medium">{s.title}</p>
                  <p className="text-sm text-muted">{TECHNIQUE_BY_ID[s.techniqueId]?.name}</p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === "techniques" && (
        <ul className="space-y-3">
          {TECHNIQUES.map((t) => (
            <li key={t.id}>
              <Card>
                <details>
                  <summary className="cursor-pointer list-none">
                    <span className="font-medium">{t.name}</span>
                    <span className="block text-sm text-muted">{t.purpose}</span>
                  </summary>
                  <div className="mt-3 space-y-3 text-sm">
                    <p>{t.explanation}</p>
                    <div>
                      <Eyebrow>Use it for</Eyebrow>
                      <p>{t.useCases.join(" · ")}</p>
                    </div>
                    <blockquote className="border-l-2 border-gold pl-3 italic">{t.example}</blockquote>
                    <div>
                      <Eyebrow>Common mistakes</Eyebrow>
                      <ul className="list-disc pl-5 text-muted">
                        {t.commonMistakes.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Tag>{t.difficulty}</Tag>
                      {t.pillars.map((p) => (
                        <Tag key={p} tone="accent">
                          {pillarName(p)}
                        </Tag>
                      ))}
                    </div>
                  </div>
                </details>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {tab === "reflect" && <ReflectionForm />}
    </div>
  );
}

function ReflectionForm() {
  const data = useTrainingData();
  const [form, setForm] = useState({ situation: "", techniqueId: "bluf", outcome: "", reflection: "", nextImprovement: "" });
  const [saved, setSaved] = useState(false);
  const field = "w-full rounded-xl border border-line bg-surface p-3 text-[15px]";
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setSaved(false);
    setForm({ ...form, [k]: e.target.value.slice(0, 1000) });
  };

  return (
    <div className="space-y-5">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          await putReflection({ id: newId("ref"), ...form, createdAt: new Date().toISOString() });
          setForm({ situation: "", techniqueId: form.techniqueId, outcome: "", reflection: "", nextImprovement: "" });
          setSaved(true);
          data.reload();
        }}
      >
        <Notice>Describe the situation in general terms. Leave out names, figures and anything confidential. Reflections stay on this device.</Notice>
        <Card className="space-y-4">
          <div>
            <label htmlFor="r-sit" className="mb-1.5 block text-sm font-medium">
              Situation
            </label>
            <textarea id="r-sit" required rows={2} className={field} value={form.situation} onChange={set("situation")} placeholder="For example, a steering committee update on a delayed project" />
          </div>
          <div>
            <label htmlFor="r-tech" className="mb-1.5 block text-sm font-medium">
              Technique attempted
            </label>
            <select id="r-tech" className={field} value={form.techniqueId} onChange={set("techniqueId")}>
              {TECHNIQUES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="r-out" className="mb-1.5 block text-sm font-medium">
              Observed outcome
            </label>
            <textarea id="r-out" required rows={2} className={field} value={form.outcome} onChange={set("outcome")} />
          </div>
          <div>
            <label htmlFor="r-ref" className="mb-1.5 block text-sm font-medium">
              Personal reflection
            </label>
            <textarea id="r-ref" rows={2} className={field} value={form.reflection} onChange={set("reflection")} />
          </div>
          <div>
            <label htmlFor="r-next" className="mb-1.5 block text-sm font-medium">
              Next improvement
            </label>
            <input id="r-next" className={field} value={form.nextImprovement} onChange={set("nextImprovement")} />
          </div>
        </Card>
        <Button type="submit">Save reflection</Button>
        {saved && (
          <p role="status" className="text-sm text-good">
            Reflection saved.
          </p>
        )}
      </form>
      {data.reflections.length > 0 && (
        <p className="text-sm text-muted">
          {data.reflections.length} reflection{data.reflections.length === 1 ? "" : "s"} logged. See them on <Link className="text-accent underline" href="/progress">Progress</Link>.
        </p>
      )}
    </div>
  );
}
