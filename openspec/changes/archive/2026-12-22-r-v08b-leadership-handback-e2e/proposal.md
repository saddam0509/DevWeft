# Proposal

## Why

Acceptance scenarios F02 (leadership part), F05 and M03 in `docs/acceptance/SCENARIO-CATALOGUE.md` had no end-to-end proof: the R-V04 suite stops at provider-stop detection and account pause. The `architect-leadership` spec promises handover on a limit pause, an anti-flap hold before a recovered leader returns, and recorded leadership events; nothing exercised that against a live controller.

## What Changes

- Rewrite `packages/devweft/src/cli/acceptance/leadership-handback-e2e.test.ts`: real `devweft serve` on a temp home, two architect candidates (primary on an anthropic account, deputy on an openai account), a stand-in `opencode` that prints a provider-limit line with a 15 s countdown reset, and a 35 s hold set through the human-gated leadership POST route.
- Tests: F02 (stop, transfer, higher token), F05 (pause clears at reset, no reclaim inside the hold, handback by `succession` after it, no launch of the primary model before reset), M03 (ordered trail stop, transfer, handback; the task resumes on the deputy and reaches `awaiting-review`).
- A product bug found here (the retry after a stop launched the paused primary's model) was fixed by the architect in the same change; its test now runs.
- No product code changes.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `architect-leadership`: acceptance evidence for handover, anti-flap handback and the combined journey.

## Impact

- **Code:** one test file; no product source.
- **Traceability:** DW-007, DW-010; ADR-017, ADR-021; acceptance F02, F05, M03.
- **No new dependency**, no network, no credentials, no owner-only item.
