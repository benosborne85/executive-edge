# Learning Framework

## Evidence-supported principles used

These are well established in learning research and inform the design. Their application here, and the claim that AI feedback approximates a coach, are product hypotheses.

| Principle | Where it appears |
|---|---|
| Deliberate practice | Specific goal (one technique), immediate feedback, immediate repetition |
| Immediate, task-specific feedback | One priority improvement grounded in quoted evidence |
| Retrieval practice | Answering from memory under a soft time target |
| Spaced practice | 30% of sessions revisit pillars not practised for 2+ days |
| Progressive challenge | Difficulty steps only on repeated evidence |
| Self-reflection | Self-assessment mode; workplace reflections |
| Transfer | Workplace challenge at the end of every session |

## Capability framework

Eight pillars (`src/content/pillars.ts`), each mapped to observable rubric dimensions:

| Pillar | Dimensions assessed |
|---|---|
| Executive brevity | directness, concision, recommendation quality, clarity |
| Gravitas | directness, recommendation quality, uncertainty handling, clarity |
| Strategic communication | strategic relevance, evidence and reasoning, recommendation quality, structure |
| Composure under pressure | structure, uncertainty handling, directness, stakeholder awareness |
| Influence and persuasion | stakeholder awareness, evidence and reasoning, structure, recommendation quality |
| Assertiveness | constructive challenge, directness, stakeholder awareness, recommendation quality |
| Storytelling | structure, clarity, strategic relevance, stakeholder awareness |
| Listening and adaptability | stakeholder awareness, clarity, constructive challenge, structure |

Each scenario assesses two to four of these, chosen for that scenario. Executive presence is not equated with extroversion, dominance, accent or any personality type, and vocal delivery is not assessed from text.

## Rubric (`rubric-v1`)

0 absent · 1 attempted but ineffective · 2 effective · 3 consistent and precise · N/A insufficient evidence. Each of the ten dimensions has its own behavioural anchors in `src/content/rubric.ts`. Changing an anchor's meaning requires bumping `RUBRIC_VERSION`; trends only compare like versions.

## Techniques

Twelve techniques (`src/content/techniques.ts`), each with purpose, explanation (under 30 seconds to read), use cases, example, common mistakes, pillars and difficulty: BLUF, PREP, Pyramid Principle, What/So What/Now What, SCR, Problem/Options/Recommendation, Acknowledge/Bridge/Respond, strategic pausing, constructive disagreement, calibrated confidence, decision-oriented communication, audience-specific framing.

## Scenarios

40 scenarios (`src/content/scenarios.ts`), five per pillar across foundation, intermediate and advanced. Each has stakeholder role and objective, the challenge, technique, time target, 3 to 6 scenario-specific criteria, rubric dimensions, an optional follow-up and a hidden example response. Content is fictional and generic.

## Starting questionnaire and learning paths

`src/content/diagnostic.ts` holds 16 frequency items (2 per pillar, 5 reverse-scored to reduce acquiescence bias). `src/domain/diagnostic.ts` scores each pillar 0 to 4 and bands the lowest three as focus areas, relative to the person's own answers, because self-report is a weak absolute measure. It is a starting prior (mapped onto the 0 to 3 rubric scale), replaced by rated session evidence as soon as it exists.

`src/content/paths.ts` defines four paths (Lead with the answer; Think and speak strategically; Composure under fire; Win support), each pairing two pillars and sequencing scenarios from foundation to advanced across three modules. `src/domain/paths.ts` computes module progress and sequential unlocking.

## Adaptive selection (`src/domain/selection.ts`)

Deterministic and explainable. The reason is shown on the Today screen.

1. A seeded random draw (date + history) picks a bucket: **50% priority, 30% reinforcement, 20% exploration** (configurable `DEFAULT_WEIGHTS`).
2. **Priority**: pillar with the lowest recent final-attempt mean (last 5 sessions); user priorities subtract 0.75; unknown pillars sit at 1.5.
3. **Reinforcement**: practised pillar not seen for the longest, at least 2 days. Falls back to priority if none is due.
4. **Exploration**: least-practised pillar.
5. **Difficulty** per pillar starts at foundation (intermediate for senior leaders). It steps up after **3 consecutive completed sessions at that level with mean ≥ 2.0 and no 0 rating**, and steps down after 2 consecutive sessions below 1.0. Streaks never raise difficulty.
6. **Scenario**: nearest difficulty, avoiding the last 8 scenarios used.

All thresholds are product hypotheses to tune with real usage.

## Progress (`src/domain/progress.ts`)

- No overall score.
- Trends per dimension need at least 4 comparable ratings (same rubric version, same source: AI or self) and are described in words ("broadly stable", "recent ratings are higher").
- Recurring themes: the lowest-rated dimension in 2+ of the last 10 sessions.

## Limitations

- Ratings from a language model are not psychometrically validated and can vary between runs.
- Comparisons across difficulty levels are approximate; harder scenarios may lower ratings.
- Self-assessment and AI ratings are kept separate in trends but are not calibrated against each other.
