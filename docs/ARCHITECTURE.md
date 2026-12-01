# Architecture

A single Next.js application. No separate backend, no database server, no paid infrastructure.

```
Browser (PWA)                                   Next.js server (Node)
┌──────────────────────────────┐                ┌──────────────────────────────────┐
│ Pages: Today Train Practise   │  POST /api/coach│ route.ts (size limit, JSON parse)│
│        Progress Settings      │ ─────────────▶ │ coachService.handleCoachRequest   │
│ TrainingFlow state machine    │                │  1 authorise (token / localhost)  │
│ domain/ selection, progress   │                │  2 rate limit (per minute)        │
│ content/ techniques scenarios │                │  3 validate (Zod)                 │
│ lib/db.ts  IndexedDB records  │                │  4 dedupe by requestId            │
│ lib/prefs.ts localStorage     │                │  5 budget guard (ledger)          │
│ lib/selfAssess.ts (offline)   │                │  6 provider.evaluate / compare    │
│ sw.js offline shell           │ ◀───────────── │  7 normalise + validate output    │
└──────────────────────────────┘   validated JSON│  8 append ledger (tokens, cost)   │
                                                 └───────────────┬──────────────────┘
                                                                 │ server-only
                                                   ┌─────────────▼─────────────┐
                                                   │ CoachProvider interface    │
                                                   │  MockCoachProvider         │
                                                   │  AnthropicCoachProvider    │
                                                   └────────────────────────────┘
```

## Layers and ownership

| Layer | Path | Notes |
|---|---|---|
| Content | `src/content/` | Pure data, versioned (`SCENARIOS_VERSION`, `TECHNIQUES_VERSION`, `RUBRIC_VERSION`) |
| Domain | `src/domain/` | Pure functions: selection algorithm, difficulty, progress; no I/O |
| AI | `src/ai/` | Contracts shared by client and server, prompts (`PROMPT_VERSION`), providers |
| Server | `src/server/` | Request pipeline, ledger, pricing, auth, rate limit; framework-independent |
| Client lib | `src/lib/` | IndexedDB repository, preferences, coaching client, self-assessment |
| UI | `src/app/`, `src/components/` | Client components; Tailwind tokens in `globals.css` |

## Data model

| Entity | Store | Key fields |
|---|---|---|
| User profile | localStorage `ee.profile.v1` | role, context, stakeholders, priorities, session length, format, experience |
| Application settings | localStorage `ee.settings.v1` | coaching mode, timer, time multiplier, speech, retention, access token |
| Capability (pillar) | content | id, target behaviours, rubric dimensions |
| Technique | content | name, purpose, explanation, use cases, example, mistakes, pillars, difficulty |
| Scenario | content | id, context, stakeholder role and objective, challenge, pillar, technique, difficulty, time, criteria, dimensions, follow-up, example |
| Training session | IndexedDB `sessions` | scenario, pillar, technique, difficulty, mode, selection reason, stage, timestamps, workplace challenge, focus dimension |
| Response attempt | IndexedDB `attempts` | session, attempt number, text, input method, duration |
| Coaching assessment | IndexedDB `assessments` | scenario id, rubric version, prompt version, difficulty, model, provider, source, feedback, rubric |
| Development observation | IndexedDB `observations` | session, pillar, dimension, note |
| Workplace reflection | IndexedDB `reflections` | situation, technique, outcome, reflection, next improvement |
| AI usage record | IndexedDB `aiUsage` + server ledger | kind, model, tokens, estimated cost |

## Reliability

- The attempt is written to IndexedDB before the coaching request. On failure the UI shows the saved answer with Retry and "Use self-assessment instead". Resuming from Today restores the exact stage.
- Drafts are saved to localStorage on every keystroke.
- The client re-validates every response against the Zod schema before rendering.
- Request IDs are the attempt IDs, so a retry after a lost response is served from the server cache without a second bill (15-minute window, in memory).

## Offline

`public/sw.js` caches the app shell and static assets (production build only). Content is bundled, so self-assessment sessions work offline. API routes are never cached.

## Scaling notes

The ledger, rate limiter and dedupe cache are single-process. For serverless or multi-instance hosting, replace `src/server/ledger.ts` with a shared store (for example a small key-value service) and move rate limits there too. This is deliberately not built for a single-user app.

## Technology versions (verified 2026-12-01)

Next.js 16.4, React 19.3, TypeScript 5.9, Tailwind CSS 4.3, Zod 4.6, `@anthropic-ai/sdk` 1.15, `idb` 8, Vitest 5.1, Playwright 1.63. shadcn/ui was not used: the component set is small enough that a few local primitives (`src/components/ui.tsx`) are simpler.
