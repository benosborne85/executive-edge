import { z } from "zod";

/**
 * Core domain vocabulary. Content (pillars, techniques, scenarios, rubric) is
 * version-controlled data validated by these schemas. Training records are
 * persisted locally in IndexedDB (see src/lib/db.ts).
 */

export const PILLAR_IDS = [
  "brevity",
  "gravitas",
  "strategic",
  "composure",
  "influence",
  "assertiveness",
  "storytelling",
  "listening",
] as const;
export const PillarId = z.enum(PILLAR_IDS);
export type PillarId = z.infer<typeof PillarId>;

export const DIMENSION_IDS = [
  "directness",
  "clarity",
  "concision",
  "strategic_relevance",
  "structure",
  "stakeholder_awareness",
  "evidence_reasoning",
  "recommendation_quality",
  "constructive_challenge",
  "uncertainty_handling",
] as const;
export const DimensionId = z.enum(DIMENSION_IDS);
export type DimensionId = z.infer<typeof DimensionId>;

export const DIFFICULTIES = ["foundation", "intermediate", "advanced"] as const;
export const Difficulty = z.enum(DIFFICULTIES);
export type Difficulty = z.infer<typeof Difficulty>;

/** Behaviourally anchored rating. "N/A" means insufficient evidence or not applicable. */
export const RATINGS = ["0", "1", "2", "3", "N/A"] as const;
export const Rating = z.enum(RATINGS);
export type Rating = z.infer<typeof Rating>;

export const Pillar = z.object({
  id: PillarId,
  name: z.string(),
  summary: z.string(),
  targetBehaviours: z.array(z.string()).min(1),
  dimensions: z.array(DimensionId).min(1),
});
export type Pillar = z.infer<typeof Pillar>;

export const Technique = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string(),
  purpose: z.string(),
  explanation: z.string().max(400),
  useCases: z.array(z.string()).min(1),
  example: z.string(),
  commonMistakes: z.array(z.string()).min(1),
  pillars: z.array(PillarId).min(1),
  difficulty: Difficulty,
});
export type Technique = z.infer<typeof Technique>;

export const Scenario = z.object({
  id: z.string().regex(/^[a-z]+-\d{2}$/),
  title: z.string(),
  context: z.string(),
  stakeholderRole: z.string(),
  stakeholderObjective: z.string(),
  challenge: z.string(),
  pillar: PillarId,
  techniqueId: z.string(),
  difficulty: Difficulty,
  responseSeconds: z.number().int().min(15).max(180),
  evaluationCriteria: z.array(z.string()).min(3).max(6),
  dimensions: z.array(DimensionId).min(2).max(4),
  followUp: z.string().optional(),
  exampleResponse: z.string(),
});
export type Scenario = z.infer<typeof Scenario>;

export const ExperienceLevel = z.enum(["emerging", "established", "senior"]);
export type ExperienceLevel = z.infer<typeof ExperienceLevel>;

export const UserProfile = z.object({
  role: z.string().max(120).default(""),
  context: z.string().max(200).default(""),
  stakeholders: z.array(z.string().max(60)).max(12).default([]),
  priorities: z.array(PillarId).max(3).default([]),
  sessionMinutes: z.union([z.literal(5), z.literal(7), z.literal(10)]).default(7),
  preferredFormat: z.enum(["voice", "text"]).default("text"),
  experience: ExperienceLevel.default("established"),
  onboardedAt: z.string().nullable().default(null),
  diagnostic: z
    .object({
      version: z.string(),
      completedAt: z.string(),
      answers: z.record(z.string(), z.number().int().min(0).max(4)),
    })
    .nullable()
    .default(null),
  activePathId: z.string().nullable().default(null),
});
export type UserProfile = z.infer<typeof UserProfile>;

export const AppSettings = z.object({
  coachingMode: z.enum(["ai", "self"]).default("ai"),
  timerEnabled: z.boolean().default(true),
  /** Multiplies every response time limit. Never penalised. */
  timeMultiplier: z.number().min(1).max(3).default(1),
  speechRecognitionEnabled: z.boolean().default(false),
  speechDisclosureAccepted: z.boolean().default(false),
  aiDisclosureAccepted: z.boolean().default(false),
  /** Days to keep response transcripts. 0 means keep until deleted. */
  transcriptRetentionDays: z.number().int().min(0).max(3650).default(0),
  accessToken: z.string().max(200).default(""),
  reducedMotion: z.boolean().default(false),
});
export type AppSettings = z.infer<typeof AppSettings>;

// ---------- Training records (IndexedDB) ----------

export type SessionStage =
  | "intro"
  | "attempt1"
  | "coaching1"
  | "attempt2"
  | "comparison"
  | "transfer"
  | "complete";

export interface TrainingSession {
  id: string;
  scenarioId: string;
  pillar: PillarId;
  techniqueId: string;
  difficulty: Difficulty;
  mode: "ai" | "self";
  selectionReason: string;
  stage: SessionStage;
  startedAt: string;
  completedAt: string | null;
  workplaceChallenge: string | null;
  /** Lowest-rated dimension after the session, used for recurring themes. */
  focusDimension: DimensionId | null;
}

export interface ResponseAttempt {
  id: string;
  sessionId: string;
  attemptNumber: 1 | 2;
  text: string;
  inputMethod: "text" | "voice";
  durationSeconds: number | null;
  createdAt: string;
  transcriptPurged?: boolean;
}

export interface RubricAssessment {
  dimension: DimensionId;
  rating: Rating;
  evidence: string;
}

export interface CoachingAssessment {
  id: string;
  sessionId: string;
  attemptId: string;
  attemptNumber: 1 | 2;
  source: "ai" | "self";
  scenarioId: string;
  rubricVersion: string;
  promptVersion: string | null;
  difficulty: Difficulty;
  model: string | null;
  provider: string | null;
  feedback: CoachingFeedback | ComparisonFeedback | null;
  rubric: RubricAssessment[];
  createdAt: string;
}

export interface CoachingFeedback {
  strength: string;
  priority_improvement: string;
  response_evidence: string;
  retry_instruction: string;
  example_alternative: string;
  rubric_assessments: RubricAssessment[];
  assessment_limitations: string;
}

export interface ComparisonFeedback extends CoachingFeedback {
  change_verdict: "improved" | "mixed" | "no_clear_change" | "declined";
  observed_changes: string[];
  remaining_development_area: string;
  workplace_challenge: string;
}

export interface DevelopmentObservation {
  id: string;
  sessionId: string;
  pillar: PillarId;
  dimension: DimensionId;
  note: string;
  createdAt: string;
}

export interface WorkplaceReflection {
  id: string;
  situation: string;
  techniqueId: string;
  outcome: string;
  reflection: string;
  nextImprovement: string;
  createdAt: string;
}

export interface AiUsageRecord {
  id: string;
  sessionId: string;
  kind: "evaluate" | "compare";
  model: string;
  provider: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  ok: boolean;
  createdAt: string;
}
