# Executive Edge: Product Requirements (MVP)

Source brief: "Executive Edge PRD and Agent Implementation Brief v1.0". This document records the MVP scope as built, and the status of each acceptance criterion.

## Value proposition

Become a more effective, concise, confident and influential communicator through five minutes of focused practice each day.

## User

A single professional in a complex corporate environment (AI governance, technology, product, transformation). Context is configurable in onboarding and Settings, not hard-coded.

## Principles applied

| Principle | How the MVP applies it |
|---|---|
| Practice over consumption | Technique intro is one short card; most of the session is two attempts |
| One improvement at a time | Feedback leads with a single priority improvement and one retry instruction |
| Realistic context | 40 stakeholder scenarios with objectives and concerns |
| Immediate repetition | Second attempt follows feedback in the same session, with the instruction pinned |
| Progressive difficulty | Difficulty rises only after three strong comparable sessions (see LEARNING_FRAMEWORK) |
| Evidence over appearance | Text-only rubric; the model is told not to judge tone, confidence, personality or accent |
| Transfer | Every session ends with a workplace challenge; reflections can be logged |
| Low friction | Two interactions from opening the app to answering (Start → I'm ready) |
| Low cost | Pre-authored content, two requests per session, economical model, server budget guard |
| Privacy by design | Local-first storage, explicit AI disclosure, no audio storage, export and delete |

## Session structure

| Stage | Screen |
|---|---|
| Introduction + Scenario | Technique card and scenario card on one screen |
| First attempt | Text or voice, soft timer that starts when you begin |
| Coaching | Strength, priority improvement, evidence, retry instruction, example, rubric, limitations; model answer revealed |
| Second attempt | Retry instruction pinned above the input |
| Comparison | Verdict, observed changes, rubric before → after, remaining development area |
| Workplace application | One concrete challenge to try this week |

## MVP acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Configure professional context | Done | Onboarding and Settings (`ProfileForm`) |
| Start a daily exercise within two interactions | Done | E2E test `completes a full AI-coached session...` |
| All eight pillars have representative scenarios | Done | 5 per pillar, 40 total; `content.test.ts` |
| Respond by text or a voice-supported workflow | Done | `ResponseInput`: record, replay, optional browser transcription, editable transcript |
| Structured, scenario-specific AI feedback | Done | Zod contracts, structured outputs, normalisation |
| Second attempt | Done | Training flow |
| Comparison without inventing evidence | Done | Prompt rule, `change_verdict` incl. `no_clear_change`; tests on identical attempts |
| History persists after reopening | Done | IndexedDB; E2E reload check |
| Progress uses behavioural assessments | Done | Per-dimension trends after 4 observations; no overall score |
| Works on mobile and desktop | Done | E2E runs on Desktop Chrome and Pixel 7 profiles |
| API failures don't lose responses | Done | Answer saved before the request; E2E failure test with reload and resume |
| Credentials not exposed to browser | Done | `server-only` import; E2E bundle scan |
| Export and delete data | Done | Settings; E2E test |
| Server-side usage limits | Done | `coachService.ts`; unit tests for rate, daily and monthly limits |
| At most two successful AI requests per session | Done | One evaluate + one compare; duplicate request IDs are served from cache |
| Usable without a paid API | Done | Self-assessment mode; E2E test asserts zero API calls |
| Automated tests pass | Done | 47 unit, 10 E2E |
| Setup and operating instructions | Done | README |

## Out of scope for MVP

See BACKLOG.md. Boardroom challenge, meeting rehearsal, executive compression, rapid-fire, and AI scenario generation are deferred to Phase 2/3. Workplace reflection (P1) was included because it was cheap and supports transfer.

## Success metrics (validation targets, not outcomes)

North Star: weekly completed deliberate practice sessions (first attempt, feedback, second attempt). Supporting metrics available in the app today: sessions per week, second-attempt rate, comparable rubric trends, reflections logged, estimated cost per session. Not yet measured: time to begin a session, coaching request success rate (the server ledger records `ok`, but no UI yet).

## Addendum: starting questionnaire and learning paths

- `/diagnostic`: 16 questions (about three minutes) on how often the person shows each behaviour. Results band the three weakest pillars as focus areas and recommend a learning path. Retake from Settings.
- Learning paths (Practise, first tab): four paths, each with three modules of 2 to 4 sessions. Modules unlock in order. One path can be active; Today follows it, then returns to the adaptive mix.
- The questionnaire stays optional: Today still offers a session immediately.
