# Executive Edge: notes for coding agents

Personal executive communication practice app. Read `docs/PRD.md`, `docs/ARCHITECTURE.md` and `docs/DECISIONS.md` before changing behaviour.

## Commands

- `npm run dev` (127.0.0.1:3000), `npm run build`, `npm start`
- `npm test` (Vitest unit), `npm run test:e2e` (Playwright; needs `npm run build` first), `npm run lint` (tsc), `npm run eval:coaching`

## Rules

- Keep the core daily session simple and cheap: at most two AI requests per session.
- Content (`src/content/`) is versioned data. Changing rubric anchors means bumping `RUBRIC_VERSION`; changing coaching prompt wording means bumping `PROMPT_VERSION` in `src/ai/prompts.ts`.
- `src/domain/` stays pure (no I/O) and fully unit-tested.
- Server code that touches API keys must import `server-only`. Never send the training history or the scenario example response to the model. Never give the coaching model tools.
- Treat learner text as untrusted data. Do not log transcripts.
- Every AI output must pass the Zod contract in `src/ai/contracts.ts` before it is stored or rendered.
- No overall "executive presence" score; trends need `MIN_TREND_OBSERVATIONS`.
- Model IDs: default `claude-haiku-5-5`; do not add date suffixes.
- British English in user-facing copy. No em dashes in copy.
