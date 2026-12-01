# Operating Cost Model

Indicative list prices cached 2026-11-03 (USD per million tokens). Verify current pricing before relying on these.

| Model | Input | Output |
|---|---|---|
| claude-haiku-5-5 (default) | $0.10 | $0.50 |
| claude-sonnet-5-5 | $2.00 | $10.00 |
| claude-opus-5-5 | $4.00 | $20.00 |

## Per-request estimate

- Input: about 1,500 to 2,500 tokens (system prompt, scenario, rubric anchors, one or two short answers).
- Output: about 800 to 1,800 tokens including adaptive thinking at `low` effort.

| Model | Per request | Per session (2 requests) | 30 sessions / month |
|---|---|---|---|
| Haiku 5.5 | ~$0.001 | ~$0.002 | ~$0.06 (about 5p) |
| Sonnet 5.5 | ~$0.02 | ~$0.04 | ~$1.20 (about 95p) |
| Opus 5.5 | ~$0.04 | ~$0.08 | ~$2.40 (about £1.90) |

These are estimates from expected token counts, not measurements. The app records actual token counts per request (Settings → Usage) so the estimate can be replaced with real data after a week.

## Fixed costs

None for local use. Optional hosting can be free on hobby tiers, but needs persistent storage for the ledger (see ARCHITECTURE.md).

## Guards

`MONTHLY_BUDGET_USD=6` (about £4.75), warning at 80%, `DAILY_REQUEST_LIMIT=40`, `RATE_LIMIT_PER_MINUTE=6`, worst-case pre-check per request, duplicate suppression, self-assessment always free.
