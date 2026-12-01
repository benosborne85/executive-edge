# Prioritised Backlog

## Next (before relying on live coaching)

1. Run the coaching eval against Haiku 5.5 and Sonnet 5.5 with a real key; tune `coach-v1` wording if any case fails. (AI)
2. Use it daily for two weeks; review token counts in Settings and replace COST_MODEL estimates with actuals. (PM)
3. Add a Content-Security-Policy with nonces before any hosted deployment. (Security)
4. Show coaching request success rate and time-to-start in Settings (metrics from the brief). (PM)

## Phase 2: Personalisation

| Priority | Item | Notes |
|---|---|---|
| Done | Baseline questionnaire (16 items) with recommended learning path; see D18 to D21 | Optional practical baseline exercises could still be added |
| P1 | Executive compression mode (90 → 60 → 30 → 15 seconds) | One compare call per step, or self-assessment |
| P1 | Boardroom challenge with stakeholder personas | Persona objective, style, concern as content |
| P1 | Meeting rehearsal with confidentiality warning | Generates questions; one AI call |
| P1 | Use profile context (role, stakeholders) to pick scenarios | Currently only priorities and experience are used |
| P2 | Rapid-fire questions | Multi-turn; watch cost |
| P2 | Enhanced progress charts (per-dimension sparklines) | After enough data exists |
| P2 | Follow-up question as an optional third attempt | Content already has `followUp` |

## Phase 3: Advanced (only after validating the core)

AI scenario generation and personalisation, multi-turn simulations, richer speech analytics (pauses, repeated phrases) from reliable timing data, optional calendar prompts, optional real-time voice.

## Known limitations

- The mock coach uses keyword heuristics and is shallow by design.
- Live model coaching has not yet been evaluated against the dataset (no key during build).
- Rating stability between model runs is unmeasured.
- Ledger, rate limiter and dedupe cache are single-process.
- Retention purge runs when the app opens, not in the background.
- Week labels on the frequency chart show day numbers only; full dates are in the accessible table and tooltips.
- No automated accessibility audit (axe) yet; keyboard, labels, focus management, reduced motion and contrast tokens were handled manually.
