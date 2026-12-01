import type { PillarId } from "@/domain/types";

/**
 * Learning paths: each path develops two pillars through three modules.
 * A module introduces a focus technique and lists its scenarios in order of
 * difficulty. Together the four paths use all 40 scenarios exactly once.
 */
export const PATHS_VERSION = "paths-v1";

export interface LearningModule {
  id: string;
  title: string;
  goal: string;
  focusTechniqueId: string;
  scenarioIds: string[];
}

export interface LearningPath {
  id: string;
  title: string;
  summary: string;
  pillars: [PillarId, PillarId];
  modules: LearningModule[];
}

export const LEARNING_PATHS: LearningPath[] = [
  {
    id: "lead-with-the-answer",
    title: "Lead with the answer",
    summary: "Be brief, direct and decisive with senior leaders, and own your position.",
    pillars: ["brevity", "gravitas"],
    modules: [
      {
        id: "bottom-line-first",
        title: "Bottom line first",
        goal: "Answer in your first sentence, every time.",
        focusTechniqueId: "bluf",
        scenarioIds: ["brevity-01", "brevity-02", "gravitas-01"],
      },
      {
        id: "ask-for-the-decision",
        title: "Ask for the decision",
        goal: "Make it obvious what you need, from whom and by when.",
        focusTechniqueId: "decision-oriented",
        scenarioIds: ["gravitas-02", "brevity-03", "brevity-04"],
      },
      {
        id: "confident-not-certain",
        title: "Confident, not certain",
        goal: "Commit where the evidence is strong and be precise about what you don't know.",
        focusTechniqueId: "calibrated-confidence",
        scenarioIds: ["composure-02", "gravitas-03", "brevity-05", "gravitas-05"],
      },
    ],
  },
  {
    id: "think-strategically",
    title: "Think and speak strategically",
    summary: "Connect detail to business outcomes and tell a story that leads to a decision.",
    pillars: ["strategic", "storytelling"],
    modules: [
      {
        id: "so-what",
        title: "Get to the so what",
        goal: "Turn facts into meaning and action for this audience.",
        focusTechniqueId: "what-so-what-now-what",
        scenarioIds: ["strategic-02", "storytelling-04", "storytelling-05"],
      },
      {
        id: "structure-the-story",
        title: "Structure the story",
        goal: "Use situation, complication and resolution to lead people to your proposal.",
        focusTechniqueId: "scr",
        scenarioIds: ["storytelling-01", "storytelling-03", "storytelling-02"],
      },
      {
        id: "frame-the-decision",
        title: "Frame the decision",
        goal: "Present options and trade-offs, then recommend one.",
        focusTechniqueId: "problem-options-recommendation",
        scenarioIds: ["strategic-04", "strategic-03", "strategic-01", "strategic-05"],
      },
    ],
  },
  {
    id: "composure-under-fire",
    title: "Composure under fire",
    summary: "Handle hostile questions calmly and challenge constructively without escalating.",
    pillars: ["composure", "assertiveness"],
    modules: [
      {
        id: "acknowledge-bridge-respond",
        title: "Acknowledge, bridge, respond",
        goal: "Take the heat out of a hard question without dodging it.",
        focusTechniqueId: "abr",
        scenarioIds: ["composure-01", "composure-03", "composure-04", "gravitas-04"],
      },
      {
        id: "disagree-well",
        title: "Disagree well",
        goal: "Say no and push back clearly, with an alternative.",
        focusTechniqueId: "constructive-disagreement",
        scenarioIds: ["assertiveness-01", "assertiveness-02", "assertiveness-04", "assertiveness-03"],
      },
      {
        id: "high-stakes-challenge",
        title: "High-stakes challenge",
        goal: "Hold your ground with the most senior and sceptical stakeholders.",
        focusTechniqueId: "prep",
        scenarioIds: ["composure-05", "assertiveness-05"],
      },
    ],
  },
  {
    id: "win-support",
    title: "Win support",
    summary: "Understand what others need and frame your case so they want to back it.",
    pillars: ["influence", "listening"],
    modules: [
      {
        id: "listen-first",
        title: "Listen first",
        goal: "Show you have understood before you try to persuade.",
        focusTechniqueId: "abr",
        scenarioIds: ["listening-01", "listening-03", "listening-04"],
      },
      {
        id: "frame-it-for-them",
        title: "Frame it for them",
        goal: "Lead with what matters to this stakeholder, backed by evidence.",
        focusTechniqueId: "audience-framing",
        scenarioIds: ["influence-01", "influence-02", "listening-02", "influence-05"],
      },
      {
        id: "bring-people-with-you",
        title: "Bring people with you",
        goal: "Align competing interests and change minds.",
        focusTechniqueId: "audience-framing",
        scenarioIds: ["influence-03", "influence-04", "listening-05"],
      },
    ],
  },
];

export const PATH_BY_ID: Record<string, LearningPath> = Object.fromEntries(LEARNING_PATHS.map((p) => [p.id, p]));
