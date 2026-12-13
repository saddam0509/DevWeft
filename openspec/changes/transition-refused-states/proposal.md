# Proposal

## Why

Real PTY evidence (docs/research/evidence/tui-mission-control-2026-12-13/transcripts/run-140x40/screens/02-down-j.txt) shows the TUI rendering `✖ fin1 transition refused · ? → ? (protected-approval-unavailable)`. Every controller-emitted `transition-refused` event already carries `{from, to, reason}`; the one refusal emitted by the serve layer — protected-merge approval, disabled under ADR-028 — carries only `{reason}`, so renderers fabricate `? → ?` for a transition whose endpoints are knowable (the task's current status and the attempted `approved-merge`).

## What Changes

- The serve-layer protected-merge refusal event now records `{from: <current status>, to: 'approved-merge', reason: 'protected-approval-unavailable'}` — the same payload shape as every controller refusal. No HTTP status, envelope, or state behaviour changes.
- The TUI `humanEventText` formatter renders the `from → to` pair only when both are present; a refusal without them renders its reason alone, never a fabricated `? → ?`.
- Regression assertions: the serve integration test checks the refusal event's `from`/`to`; the TUI model test pins both render forms.

## Capabilities

### New Capabilities

<!-- none -->

### Modified Capabilities

- `controller`: the transition-refused event contract — refusals record the attempted `from`/`to` (including the serve-layer protected-approval refusal).

## Impact

- `packages/devweft/src/cli/serve.ts` (one payload line), `packages/devweft/src/tui/model.ts` (formatter), tests in `serve.test.ts` and `model.test.ts`. No new dependencies, no API break (additive event fields), no ADR change.

## Traceability

- PRD: DW-010 (controller transition chokepoint), DW-024 (TUI).
- ADR: ADR-014, ADR-017 (chokepoint + events), ADR-028 (protected approval disabled).
- GitHub issue: none yet (IMPL R-B07).
- EXECUTION.md: controller refusal scenarios; TUI "Event sentences, not JSON".
- Out of scope: `packages/web` formatting (reported to the architect, not edited here); the flaky-test fix (test-only, no behaviour change).
- Owner approval required: none — no new dependency, spend, install or protected setting.
