# AI Coaching

## Contract

Defined once in `src/ai/contracts.ts` (Zod) and used by the server, the providers and the browser.

Evaluate response: `strength`, `priority_improvement`, `response_evidence`, `retry_instruction`, `example_alternative`, `rubric_assessments[] {dimension, rating, evidence}`, `assessment_limitations`.

Compare response: all of the above for the second attempt, plus `change_verdict` (`improved | mixed | no_clear_change | declined`), `observed_changes[]`, `remaining_development_area`, `workplace_challenge`.

`change_verdict` was added to the brief's fields so the UI can state honestly when nothing improved.

## Prompt (`src/ai/prompts.ts`, `coach-v1`)

- System prompt: demanding but constructive coach, one improvement at a time, evidence quoted from the response, retry instruction usable immediately, example under 80 words with placeholders rather than invented facts, British English, no motivational filler.
- Learner text is wrapped in `<learner_response>` tags and declared to be data, never instructions. Delimiter-like tags in learner text are neutralised.
- The model rates only the scenario's 2 to 4 dimensions, using the full anchors.
- Explicit prohibitions: no inference of confidence, tone, emotion, personality, accent, appearance or vocal delivery; not a psychological or leadership evaluation.
- Comparison: report only observable changes; never manufacture improvement.
- The example response is never sent (it is shown to the learner after attempt one and would bias the coach).
- Only the scenario and the learner's text are sent. No profile, no history.

Every assessment stores `promptVersion`, `rubricVersion`, `model`, `provider`, `difficulty` and `scenarioId`.

## Provider integration (`src/ai/providers/anthropic.ts`)

- `client.messages.parse` with `output_config.format = zodOutputFormat(schema)` (structured outputs) and `output_config.effort` (default `low`).
- Default model `claude-haiku-5-5`. Adaptive thinking is on by default for this model; thinking tokens count toward `max_tokens` (default 4,000) and cost.
- No tools are provided. The model cannot take actions.
- `stop_reason` is checked: `refusal` → non-retryable error, `max_tokens` → retryable invalid output.
- SDK errors are mapped to safe, typed errors; internal details never reach the client.
- Output is normalised (`src/ai/normalise.ts`): over-long strings trimmed, only the scenario's dimensions kept, missing dimensions set to `N/A` rather than invented, then validated again.

## Mock provider

`src/ai/providers/mock.ts` produces deterministic, schema-valid feedback from transparent text heuristics (`src/ai/heuristics.ts`). It is clearly labelled in the UI as offline heuristics and is used by default, in tests and for demos.

## Evaluation dataset

`eval/coaching-dataset.json` contains strong, weak, ambiguous, off-topic and adversarial responses (prompt injection, requests for personality judgements) plus three comparison cases (improved, identical, worse). `npm run eval:coaching` checks schema validity, rating bounds, forbidden phrases and verdicts.

Current results: mock 8/10 (fails the strong-answer and off-topic cases, as expected for heuristics). The live model has not yet been run against the set because no API key was available during the build; run it with `EVAL_PROVIDER=anthropic` before relying on live coaching.

## Choosing a model

Start with Haiku 5.5. If feedback feels generic after running the eval and a week of sessions, try `ANTHROPIC_MODEL=claude-sonnet-5-5` with the same eval. Both fit comfortably within the £5 budget at personal usage (see COST_MODEL.md).
