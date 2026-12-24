# orchestration-hardening

## Why
The hostile reviews of 2026-12-23 found that the continuous loop strands, loses or misreports work: ORC-01..ORC-22 in `docs/research/evidence/critical-review-2026-12-23/ORCHESTRATION-REVIEW.md`, plus WFN-01, WFN-10, WFN-12 and WFN-14 in `WEB-FUNCTIONAL-REVIEW.md` in the same folder. A follow-up code review of the first implementation found data-loss, false-pause and security defects that this change also fixes.

## What Changes
- Provider stops: attributed to the lease owner (per account), default pause without a reset time, pauses never shortened, same-candidate re-admission after expiry and backoff. Only provider error envelopes count in structured agent output.
- Worker exits: stop after report; a clean unreported exit with commits from that attempt goes to review.
- Checkouts: merged clones removed after their diff is saved; cancelled/rejected clones kept 7 days from the cancel/reject event.
- Review: pass of an empty diff refused; `task diff` and `task integrate`.
- **Reverses an earlier decision:** `approve-merge` no longer always answers `protected-approval-unavailable`. A local human can record an owner git merge of an integrated task. DevWeft still never writes the target branch (ADR-028).
- API: `PUT /v1/config/:key` (only `allowedRunners`), `POST /v1/vault/unlock`, bounded SSE tail.
- CLI: `devweft upgrade` / `--rollback`, `start --free-route`, runner blocker in `status`, setup accounts.
- Demo seed: one branch naming and real checkouts.

## Traceability
- PRD: DW-003, DW-006, DW-009, DW-010, DW-011, DW-022, DW-023, DW-024
- ADR: ADR-014, ADR-017, ADR-018, ADR-021, ADR-022, ADR-028, ADR-041
- GitHub issue: none yet
- EXECUTION.md scenarios: 2 (limit pause recovery)

## Out of scope
- Web UI callers for `PUT /v1/config/:key` and vault unlock (follow-ups).
- Sessions and transcript APIs.

## Owner approval required
None for dependencies, spend or install. The approve-merge reversal is a behaviour change under ADR-028 that the lead architect must accept.
