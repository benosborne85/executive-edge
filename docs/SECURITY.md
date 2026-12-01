# Privacy and Security Notes

## Data flows

| Data | Stored | Leaves the device? |
|---|---|---|
| Profile, settings | localStorage | No (access token is sent only to your own server) |
| Sessions, attempts, assessments, reflections | IndexedDB | No |
| Response text (AI mode only) | Not stored on the server | Sent to your server, then to the AI provider, with the scenario |
| Audio | In memory for replay; discarded when you leave the page | Never |
| Browser transcription (opt-in) | Transcript only | Depends on browser; Chrome processes speech on Google servers. Disclosed in Settings |
| Usage ledger | Server file `.data/usage-ledger.json` (mode 600) | No; token counts and cost only |

## Controls implemented

- **Credentials**: `ANTHROPIC_API_KEY` read only in server code; the Anthropic adapter imports `server-only`; E2E test scans client bundles for key patterns.
- **Access**: AI endpoints require `APP_ACCESS_TOKEN` (constant-time compare) when set; without it only localhost Host headers are accepted and the npm scripts bind to `127.0.0.1`. The Host check alone is spoofable, so hosted deployments must set a token (`REQUIRE_ACCESS_TOKEN=true` or Vercel detection enforces this).
- **Rate limiting and budget**: per-minute limit, daily request cap, monthly budget with worst-case pre-check; a corrupt ledger pauses AI rather than resetting spend.
- **Input validation**: Zod schemas, 4,000-character responses, 20 KB request bodies, known scenario IDs only.
- **Output validation**: schema validation on the server and again in the browser before rendering. React escapes all text.
- **Prompt injection**: learner text delimited and declared as data; delimiter spoofing neutralised; no tools; output constrained to a schema; adversarial cases in the eval set.
- **Error handling**: generic messages to the client; no stack traces or provider details; server logs record error class names only, never transcripts.
- **Headers**: `nosniff`, `no-referrer`, `X-Frame-Options: DENY`, Permissions-Policy limiting microphone to self; `X-Powered-By` disabled; `noindex`.
- **Disclosure**: one-time AI disclosure before the first AI session; warnings against confidential information in onboarding, reflections and the disclosure.
- **Retention and deletion**: configurable transcript retention (removes text and quoted evidence, keeps ratings); full export; full deletion.

## Responsible AI

Assessments are presented as practice feedback with stated limitations, not psychological evaluations, leadership assessments or employment suitability measures. No facial analysis, emotion recognition, accent scoring or biometric profiling.

## Residual risks and open items

- No Content-Security-Policy yet (Next.js inline scripts need a nonce setup). Low risk for a local single-user app; add before public hosting.
- The access token is stored in localStorage; acceptable for a personal device, not for shared machines.
- In-memory rate limiter and dedupe cache reset on restart.
- The browser speech service is outside our control; it is off by default.
- Anthropic's own data retention applies to text sent for coaching. Check your organisation's policy before entering work-related details.
