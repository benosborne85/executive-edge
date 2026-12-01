"use client";

import { useState } from "react";
import type { CoachingFeedback, ComparisonFeedback, DimensionId, Rating, RubricAssessment, Scenario } from "@/domain/types";
import { DIMENSION_BY_ID, RATING_SCALE } from "@/content/rubric";
import { Button, Card, Eyebrow, cx } from "./ui";

const RATING_LABEL: Record<string, string> = Object.fromEntries(RATING_SCALE.map((r) => [r.rating, r.label]));

export function RatingDots({ rating }: { rating: Rating }) {
  if (rating === "N/A") return <span className="text-xs text-muted">Not assessed</span>;
  const n = Number(rating);
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${rating} of 3, ${RATING_LABEL[rating]}`} role="img">
      {[1, 2, 3].map((i) => (
        <span key={i} className={cx("h-2 w-5 rounded-full", i <= n ? "bg-accent" : "bg-surface-2")} />
      ))}
      <span className="ml-1 text-xs text-muted">{RATING_LABEL[rating]}</span>
    </span>
  );
}

export function RubricList({ items, compareWith }: { items: RubricAssessment[]; compareWith?: RubricAssessment[] }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((r) => {
        const before = compareWith?.find((b) => b.dimension === r.dimension);
        return (
          <li key={r.dimension} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">{DIMENSION_BY_ID[r.dimension]?.name ?? r.dimension}</span>
              <span className="flex items-center gap-3">
                {before && (
                  <span className="text-xs text-muted">
                    was {before.rating === "N/A" ? "N/A" : before.rating} →
                  </span>
                )}
                <RatingDots rating={r.rating} />
              </span>
            </div>
            {r.evidence && <p className="mt-1 text-sm text-muted">{r.evidence}</p>}
          </li>
        );
      })}
    </ul>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Eyebrow>{label}</Eyebrow>
      <div className="mt-1 text-[15px] leading-relaxed">{children}</div>
    </div>
  );
}

export function FeedbackView({ feedback, source }: { feedback: CoachingFeedback; source: "ai" | "self" | "mock" }) {
  const [showRubric, setShowRubric] = useState(false);
  return (
    <Card className="space-y-4" aria-label="Coaching feedback">
      <Section label="What worked">{feedback.strength}</Section>
      <div className="rounded-xl bg-accent-soft p-4">
        <Eyebrow className="text-accent">Priority improvement</Eyebrow>
        <p className="mt-1 text-[15px] font-medium leading-relaxed">{feedback.priority_improvement}</p>
        <p className="mt-2 text-sm text-muted">{feedback.response_evidence}</p>
      </div>
      <Section label="For your next attempt">{feedback.retry_instruction}</Section>
      <Section label="For example">
        <blockquote className="border-l-2 border-gold pl-3 italic text-ink/90">{feedback.example_alternative}</blockquote>
      </Section>
      <div>
        <Button variant="ghost" className="-ml-3" aria-expanded={showRubric} onClick={() => setShowRubric((v) => !v)}>
          {showRubric ? "Hide" : "Show"} rubric ratings
        </Button>
        {showRubric && <RubricList items={feedback.rubric_assessments} />}
      </div>
      <p className="text-xs text-muted">
        {source === "self" ? "Self-assessment. " : source === "mock" ? "Practice coach (offline heuristics). " : "AI coaching. "}
        {feedback.assessment_limitations}
      </p>
    </Card>
  );
}

const VERDICT_COPY: Record<ComparisonFeedback["change_verdict"], { title: string; tone: string }> = {
  improved: { title: "Your second attempt was stronger", tone: "text-good" },
  mixed: { title: "Some things improved, some did not", tone: "text-warn" },
  no_clear_change: { title: "No clear change between attempts", tone: "text-muted" },
  declined: { title: "The second attempt was less effective", tone: "text-warn" },
};

export function ComparisonView({
  comparison,
  firstRubric,
  firstText,
  secondText,
}: {
  comparison: ComparisonFeedback;
  firstRubric: RubricAssessment[];
  firstText: string;
  secondText: string;
}) {
  const [showText, setShowText] = useState(false);
  const v = VERDICT_COPY[comparison.change_verdict];
  return (
    <Card className="space-y-4" aria-label="Comparison of attempts">
      <h2 className={cx("font-serif text-xl", v.tone)}>{v.title}</h2>
      {comparison.observed_changes.length > 0 ? (
        <Section label="What changed">
          <ul className="list-disc space-y-1 pl-5">
            {comparison.observed_changes.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </Section>
      ) : (
        <Section label="What changed">No observable changes were identified.</Section>
      )}
      <Section label="Still to develop">{comparison.remaining_development_area}</Section>
      <div>
        <Eyebrow>Ratings, second attempt</Eyebrow>
        <RubricList items={comparison.rubric_assessments} compareWith={firstRubric} />
      </div>
      <div>
        <Button variant="ghost" className="-ml-3" aria-expanded={showText} onClick={() => setShowText((s) => !s)}>
          {showText ? "Hide" : "Show"} both attempts
        </Button>
        {showText && (
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-surface-2 p-3 text-sm">
              <Eyebrow>First</Eyebrow>
              <p className="mt-1 whitespace-pre-wrap">{firstText || "(transcript removed)"}</p>
            </div>
            <div className="rounded-xl bg-surface-2 p-3 text-sm">
              <Eyebrow>Second</Eyebrow>
              <p className="mt-1 whitespace-pre-wrap">{secondText || "(transcript removed)"}</p>
            </div>
          </div>
        )}
      </div>
      <p className="text-xs text-muted">{comparison.assessment_limitations}</p>
    </Card>
  );
}

/** Zero-cost self-assessment against the same behaviourally anchored rubric. */
export function SelfAssessForm({
  scenario,
  onDone,
  submitLabel,
}: {
  scenario: Scenario;
  onDone: (ratings: { dimension: DimensionId; rating: Rating }[]) => void;
  submitLabel: string;
}) {
  const [ratings, setRatings] = useState<Partial<Record<DimensionId, Rating>>>({});
  const complete = scenario.dimensions.every((d) => ratings[d]);
  return (
    <Card className="space-y-5" aria-label="Self-assessment">
      <div>
        <h2 className="font-serif text-xl">Rate your response</h2>
        <p className="text-sm text-muted">Be honest and specific. Choose the description that best matches what you actually said.</p>
      </div>
      {scenario.dimensions.map((d) => {
        const def = DIMENSION_BY_ID[d];
        return (
          <fieldset key={d} className="space-y-2">
            <legend className="text-sm font-medium">
              {def.name}: <span className="font-normal text-muted">{def.question}</span>
            </legend>
            {(["0", "1", "2", "3", "N/A"] as Rating[]).map((r) => (
              <label key={r} className={cx("flex cursor-pointer gap-3 rounded-lg border p-2.5 text-sm", ratings[d] === r ? "border-accent bg-accent-soft" : "border-line")}>
                <input type="radio" name={`self-${d}`} value={r} checked={ratings[d] === r} onChange={() => setRatings((x) => ({ ...x, [d]: r }))} className="mt-0.5 accent-[var(--accent)]" />
                <span>
                  <span className="font-medium">{r}</span> · {r === "N/A" ? "Not applicable or can't tell" : def.anchors[Number(r) as 0 | 1 | 2 | 3]}
                </span>
              </label>
            ))}
          </fieldset>
        );
      })}
      <Button disabled={!complete} onClick={() => onDone(scenario.dimensions.map((d) => ({ dimension: d, rating: ratings[d]! })))}>
        {submitLabel}
      </Button>
    </Card>
  );
}
