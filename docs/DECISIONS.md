# Decision Log

All decisions below are reversible unless noted. Date: 2026-12-01.

| # | Decision | Reason | Revisit when |
|---|---|---|---|
| D1 | Single Next.js app with route handlers; no separate backend or database | Brief asks for minimal infrastructure; single user | Multi-device sync is needed |
| D2 | Default coaching model `claude-haiku-5-5`, effort `low`, configurable via env | Lowest cost by far (~5p a month); quality to be confirmed by the eval set | Live eval or real use shows generic feedback; try Sonnet 5.5 |
| D3 | Mock provider is the default `AI_PROVIDER` | App runs with zero setup and zero cost; tests are deterministic | Never for production use; switch with one env var |
| D4 | Structured outputs via `messages.parse` + Zod, plus post-normalisation | Guarantees shape; normalisation handles length and dimension subsets without failing the session | Provider adds length constraints to structured outputs |
| D5 | Added `change_verdict` to comparison output | Lets the UI say "no clear change" honestly; supports "do not manufacture improvements" | No |
| D6 | Introduction and scenario on one screen | Meets "start within two interactions" and keeps the intro under 30 seconds | User testing shows overload |
| D7 | Timer is soft and starts on first keystroke or recording; extended time multipliers | Do not penalise preparation or accessibility needs | No |
| D8 | Browser speech recognition off by default, disclosed when enabled | It may send audio to a third party | Local transcription becomes practical |
| D9 | Audio never stored; replay from memory only | Privacy by design, brief says no raw audio retention by default | Speech analytics are added |
| D10 | Self-assessment uses the same rubric and pre-authored guidance per dimension | Zero-cost fallback that still teaches | No |
| D11 | Access rule: token when configured, else localhost only; npm scripts bind to 127.0.0.1 | Prevents an accidentally exposed server spending the budget | Hosting is set up |
| D12 | Budget in USD with a GBP display rate | Provider prices are USD | No |
| D13 | Selection thresholds: 50/30/20 buckets, 2-day spacing, promote after 3 sessions ≥ 2.0 with no 0, demote after 2 < 1.0, trends need 4 ratings | Transparent starting hypotheses from the brief | After 4 to 6 weeks of real data |
| D14 | Trends use one assessment source (AI or self, whichever dominates) | Self and AI ratings are not calibrated against each other | Calibration study |
| D15 | Local UI primitives instead of shadcn/ui | Fewer dependencies for a small component set | Component count grows |
| D16 | Workplace reflection (P1) built in MVP | Small, supports the transfer principle | No |
| D17 | Example responses never sent to the model | Avoids anchoring the coach on one answer | Eval shows it improves calibration |
| D18 | Starting questionnaire is a 16-item frequency self-report (2 per pillar, 5 reverse-scored), banded relative to the person's own answers | Quick, free (no AI call), and avoids treating self-report as an absolute score | Session evidence disagrees with it often |
| D19 | Four learning paths of three modules each cover all 40 scenarios exactly once; modules unlock in order | Gives structure without new content; every scenario has a home | More scenarios are written |
| D20 | An active path drives Today's session until finished, then the adaptive mix resumes; the questionnaire seeds selection as a prior until sessions give evidence | Keeps the path coherent while still adapting afterwards | Users stall on a path |
| D21 | Recommended path always contains the weakest questionnaire pillar | Recommendation matches the top focus area shown | No |

## Escalations (need Ben's decision)

| Item | Options | Recommendation |
|---|---|---|
| Live model choice | Haiku 5.5 (default) vs Sonnet 5.5 | Run `npm run eval:coaching` with both; keep Haiku unless Sonnet is clearly better |
| Hosting | Local only vs hosted with token | Stay local until the core habit is validated |
