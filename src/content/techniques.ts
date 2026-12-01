import type { Technique } from "@/domain/types";

export const TECHNIQUES_VERSION = "techniques-v1";

export const TECHNIQUES: Technique[] = [
  {
    id: "bluf",
    name: "BLUF: Bottom Line Up Front",
    purpose: "Give a busy listener the conclusion before the reasoning.",
    explanation:
      "Open with your answer, recommendation or decision request in one sentence. Then give the two or three reasons that matter most. Stop when the listener has enough to act.",
    useCases: ["Answering a direct executive question", "Status updates", "Decision requests"],
    example:
      "We should pause the vendor migration for six weeks. Two critical integrations are failing testing, and fixing them now costs less than a failed cutover.",
    commonMistakes: [
      "Opening with background before the answer",
      "Stating several bottom lines instead of one",
      "Burying the ask in the final sentence",
    ],
    pillars: ["brevity", "strategic", "gravitas"],
    difficulty: "foundation",
  },
  {
    id: "prep",
    name: "PREP: Point, Reason, Example, Point",
    purpose: "Make a short argument that is easy to follow and remember.",
    explanation:
      "State your point. Give the main reason. Add one concrete example or data point. Restate the point, ideally as an action.",
    useCases: ["Impromptu questions", "Making a case in a meeting", "Short opinions"],
    example:
      "We should standardise on one AI platform. Fragmentation is tripling our assurance effort. Last quarter, three teams ran separate model reviews for the same use case. One platform lets us review once and reuse.",
    commonMistakes: [
      "Giving several reasons and no example",
      "Using a generic example rather than a specific one",
      "Forgetting to return to the point",
    ],
    pillars: ["brevity", "influence", "composure"],
    difficulty: "foundation",
  },
  {
    id: "pyramid",
    name: "Pyramid Principle",
    purpose: "Lead with the governing idea, supported by grouped arguments.",
    explanation:
      "Start with the single governing thought. Support it with three or fewer grouped arguments that do not overlap. Each argument can be expanded only if asked.",
    useCases: ["Board papers", "Complex recommendations", "Synthesising analysis"],
    example:
      "We are ready to scale the pilot. It met its accuracy target, the operating model is staffed, and the risk controls passed audit.",
    commonMistakes: [
      "Listing findings without a governing idea",
      "Overlapping supporting arguments",
      "Too many supporting points",
    ],
    pillars: ["strategic", "brevity", "storytelling"],
    difficulty: "intermediate",
  },
  {
    id: "what-so-what-now-what",
    name: "What, So What, Now What",
    purpose: "Turn information into meaning and action.",
    explanation:
      "What: the fact or development. So what: why it matters to this audience. Now what: what you recommend or what happens next.",
    useCases: ["Explaining a risk", "Reporting data", "Escalations"],
    example:
      "Model accuracy has dropped 8% since March. That puts our fraud losses at risk of rising by roughly £2m a year. I recommend we retrain this month and add drift monitoring.",
    commonMistakes: [
      "Spending most of the time on the What",
      "A So What that is not specific to the audience",
      "A Now What with no owner or timing",
    ],
    pillars: ["strategic", "brevity", "composure"],
    difficulty: "foundation",
  },
  {
    id: "scr",
    name: "Situation, Complication, Resolution",
    purpose: "Create a short narrative that leads naturally to your proposal.",
    explanation:
      "Situation: the shared, uncontroversial starting point. Complication: what changed or what is at risk. Resolution: what you propose and why it resolves the complication.",
    useCases: ["Opening a presentation", "Framing a change", "Storytelling for buy-in"],
    example:
      "Our customer service model has served us well for five years. Contact volumes have risen 40% and wait times are now our top complaint. A triage assistant would resolve a third of queries before they reach an agent.",
    commonMistakes: [
      "A Situation that is too long or contested",
      "A Complication that is not felt by the audience",
      "A Resolution that does not address the Complication",
    ],
    pillars: ["storytelling", "influence", "strategic"],
    difficulty: "intermediate",
  },
  {
    id: "problem-options-recommendation",
    name: "Problem, Options, Recommendation",
    purpose: "Show you have considered alternatives before asking for a decision.",
    explanation:
      "Define the problem in one sentence. Present two or three genuine options with their main trade-off. Recommend one and say why.",
    useCases: ["Investment decisions", "Resource requests", "Escalating a choice"],
    example:
      "We cannot meet the March deadline with current staffing. We can cut scope, add two contractors at £80k, or move to May. I recommend contractors, because the March date drives a regulatory commitment.",
    commonMistakes: [
      "Straw-man options that make the choice obvious",
      "Too many options",
      "No clear recommendation at the end",
    ],
    pillars: ["strategic", "influence", "gravitas"],
    difficulty: "intermediate",
  },
  {
    id: "abr",
    name: "Acknowledge, Bridge, Respond",
    purpose: "Handle a hostile or difficult question without becoming defensive.",
    explanation:
      "Acknowledge the concern genuinely and briefly. Bridge to the point that addresses it. Respond with your substantive answer and evidence.",
    useCases: ["Hostile questions", "Objections", "Criticism in a meeting"],
    example:
      "You're right that the last rollout overran. The lesson we took was to stage releases. That is why this plan has three gates, each with a go or no-go decision.",
    commonMistakes: [
      "Over-apologising in the acknowledgement",
      "Using the bridge to dodge the question",
      "Acknowledging without ever responding",
    ],
    pillars: ["composure", "listening", "assertiveness"],
    difficulty: "intermediate",
  },
  {
    id: "strategic-pausing",
    name: "Strategic pausing",
    purpose: "Use silence to think, signal confidence and let key points land.",
    explanation:
      "Pause briefly before answering a hard question, and after your most important sentence. Replace filler words with silence. In text practice, this shows up as fewer fillers and shorter, deliberate sentences.",
    useCases: ["Hard questions", "Delivering key messages", "Reducing filler words"],
    example:
      "(pause) The short answer is no. (pause) We will not hit the date without dropping the reporting module.",
    commonMistakes: [
      "Filling every gap with 'um' or 'so'",
      "Rushing past the key sentence",
      "Pausing so long it reads as uncertainty",
    ],
    pillars: ["composure", "gravitas"],
    difficulty: "foundation",
  },
  {
    id: "constructive-disagreement",
    name: "Constructive disagreement",
    purpose: "Disagree in a way that strengthens the decision and the relationship.",
    explanation:
      "Name the shared goal. State your disagreement plainly and specifically. Give your reason. Offer an alternative or a way to test the difference.",
    useCases: ["Challenging a senior colleague", "Pushing back on a plan", "Debating priorities"],
    example:
      "We both want this live before the audit. I disagree with skipping user testing, because the last unvalidated release cost us a month of fixes. Could we run a five-day test with ten users instead?",
    commonMistakes: [
      "Softening until the disagreement disappears",
      "Making it personal",
      "Disagreeing without an alternative",
    ],
    pillars: ["assertiveness", "influence", "listening"],
    difficulty: "intermediate",
  },
  {
    id: "calibrated-confidence",
    name: "Calibrated confidence",
    purpose: "Express exactly the level of certainty the evidence supports.",
    explanation:
      "Separate what you know, what you believe and what you do not yet know. Commit firmly where evidence is strong, give ranges where it is not, and say how you will reduce the uncertainty.",
    useCases: ["Forecasts", "Risk discussions", "Questions you cannot fully answer"],
    example:
      "I'm confident the cost is between £1.2m and £1.5m. I'm less certain about timing, which depends on the vendor. We'll know by the 15th.",
    commonMistakes: [
      "Hedging every statement equally",
      "Projecting certainty the evidence does not support",
      "Admitting uncertainty without a plan to resolve it",
    ],
    pillars: ["gravitas", "composure", "strategic"],
    difficulty: "advanced",
  },
  {
    id: "decision-oriented",
    name: "Decision-oriented communication",
    purpose: "Make it obvious what decision you need, from whom and by when.",
    explanation:
      "State the decision required at the start. Give only the information needed to make it. Close by restating the decision, the options and the deadline.",
    useCases: ["Steering committees", "Escalations", "Approval requests"],
    example:
      "I need a decision today on whether to extend the pilot by one month. Extending costs £40k and gives us the data the risk committee asked for. Can I confirm the extension?",
    commonMistakes: [
      "Presenting information without saying what it is for",
      "No deadline for the decision",
      "Asking the wrong person to decide",
    ],
    pillars: ["strategic", "gravitas", "brevity"],
    difficulty: "intermediate",
  },
  {
    id: "audience-framing",
    name: "Audience-specific framing",
    purpose: "Translate the same message into what this audience cares about.",
    explanation:
      "Identify the stakeholder's primary concern (cost, risk, growth, delivery, people). Lead with how your message affects that concern. Use their vocabulary, not yours.",
    useCases: ["Explaining technical topics to executives", "Cross-functional influence", "Tailoring updates"],
    example:
      "For the CFO: this reduces our compliance exposure and avoids an estimated £300k in remediation. For the CTO: this removes three duplicate pipelines we maintain today.",
    commonMistakes: [
      "Using technical jargon with non-technical audiences",
      "Guessing the concern rather than checking it",
      "Changing the substance rather than the framing",
    ],
    pillars: ["influence", "listening", "storytelling"],
    difficulty: "advanced",
  },
];

export const TECHNIQUE_BY_ID: Record<string, Technique> = Object.fromEntries(
  TECHNIQUES.map((t) => [t.id, t]),
);
