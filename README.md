# Executive Edge

A personal, local-first app for five to seven minutes of daily executive communication practice.

Each session follows **Learn → Practise → Evaluate → Repeat → Transfer**: one technique, a realistic stakeholder challenge, a first attempt, focused coaching, a second attempt, an honest comparison, and one behaviour to try at work.

## Quick start

Requirements: Node.js 20.9 or later (tested on 22).

```bash
npm install
cp .env.example .env.local      # optional; defaults to the free mock coach
npm run dev                     # http://127.0.0.1:3000
```

Open the app and press **Start today's session**. No sign-up, no setup required.

For the installable PWA and offline shell, use a production build:

```bash
npm run build && npm start      # http://127.0.0.1:3000
```

Both scripts bind to `127.0.0.1` only, so the AI endpoint is not reachable from other machines.

## Coaching modes

| Mode | Set by | Cost | Quality |
|---|---|---|---|
| Mock coach | `AI_PROVIDER=mock` (default) | Free | Surface heuristics. For development and trying the flow. |
| AI coaching | `AI_PROVIDER=anthropic` + key | About £0.001 per request on Claude Haiku 5.5 | Real, scenario-specific feedback |
| Self-assessment | Settings → Coaching mode | Free, nothing leaves the device | Your own rating against the same rubric |

### Enable live AI coaching

1. Create an API key at the Anthropic Console. A Claude subscription does not include API usage; the API is billed separately.
2. In `.env.local`:
   ```
   AI_PROVIDER=anthropic
   ANTHROPIC_API_KEY=sk-ant-...
   ANTHROPIC_MODEL=claude-haiku-5-5
   ```
3. Restart the server. Settings → Server status should show `anthropic (claude-haiku-5-5)`.
4. Optionally run the coaching evaluation against the live model (about ten requests, well under 1p):
   ```bash
   EVAL_PROVIDER=anthropic ANTHROPIC_API_KEY=sk-ant-... npm run eval:coaching
   ```

The key is read only on the server (`src/ai/providers/anthropic.ts` imports `server-only`) and never reaches the browser.

## Budget and limits

Enforced server-side using a persistent ledger at `.data/usage-ledger.json` (token counts and cost only, never responses):

- `MONTHLY_BUDGET_USD` (default 6, about £4.75): requests that could exceed it are refused.
- `DAILY_REQUEST_LIMIT` (default 40) and `RATE_LIMIT_PER_MINUTE` (default 6).
- Duplicate submissions reuse the first result instead of making a second call.
- A standard session makes at most two successful AI requests.

Usage and estimated cost are shown in Settings. See `docs/COST_MODEL.md`.

## Hosting (optional)

The app is designed to run locally. If you deploy it:

1. Set `APP_ACCESS_TOKEN` (16+ characters) and `REQUIRE_ACCESS_TOKEN=true`.
2. Enter the same token in Settings → Access token on each device.
3. Use a single instance with a persistent disk for the ledger, or replace the ledger with a shared store (see `docs/ARCHITECTURE.md`).

Without a token, AI requests are accepted only on localhost.

## Tests

```bash
npm test                 # unit tests (Vitest)
npm run build && npm run test:e2e   # end-to-end, desktop and mobile (Playwright)
npm run eval:coaching    # coaching evaluation set against the mock coach
npm run lint             # TypeScript type check
```

## Project layout

```
src/content/     Version-controlled pillars, rubric, 12 techniques, 40 scenarios, guidance
src/domain/      Types, adaptive selection, progress calculations (pure, tested)
src/ai/          Contracts (Zod), versioned prompts, providers (mock, Anthropic), normalisation
src/server/      Coaching pipeline: auth, rate limit, budget guard, ledger, pricing
src/lib/         Browser storage (IndexedDB, localStorage), coaching client, self-assessment
src/app/         Pages: Today, Train, Practise, Progress, Settings, Onboarding; API routes
docs/            PRD, architecture, learning framework, AI coaching, security, decisions, backlog
eval/            Coaching evaluation dataset
```

## Your data

Training records live in your browser's IndexedDB; preferences in localStorage. Settings lets you export everything as JSON, set transcript retention, and delete all data. Audio recordings are never stored or uploaded.
