# Proposal

## Why

The lease epoch ack proves a holder acknowledged its epoch, but nothing records which revision of the common instructions it actually loaded. When AGENTS.md or the continuity docs change mid-epoch, the current holder keeps governing from a stale revision with no durable signal. R-B04 (MM-02) adds an instruction-revision digest to the activation ack so a mismatch is observable and the holder is told once to re-read and re-ack.

## What Changes

- Add a deterministic instruction digest in `scripts/ops/devweft_watchdog.py`: sha256 over `AGENTS.md`, `docs/planning/MASTER-PROGRAMME.md`, `docs/operations/ARCHITECT-HANDOVER.md`, `docs/operations/WORKER-PROCEDURE.md` in that fixed order (relative paths are part of the digest input).
- Add read-only `devweft_watchdog.py instructions digest` printing the aggregate digest and each per-file sha256.
- Extend `lease ack` with optional `--instructions <digest>`; record lease field `acked_instructions` only when the argument is supplied (legacy ack without it leaves the field unset).
- `lease check` (holder) and `status` report whether the holder's acked digest matches the current tree: `matched`, `mismatch`, or `not acknowledged`.
- On mismatch, the watchdog sends the holder ONE bounded notice per new digest via the existing queued notify path (`_send_lease_message`, no keys): "instructions changed since your ack: re-read <changed files> and re-ack". Mismatch alone never fails over or revokes the lease; it is a finding only.
- Add a concise numbered "Architect activation protocol" section to `docs/operations/ARCHITECT-HANDOVER.md` (identical for Claude/Codex/Grok) with the exact commands, and one pointer line in `AGENTS.md`.
- Backward compatible: a legacy `lease ack` without `--instructions` still works and is reported as `instructions: not acknowledged`.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `development-architect-lease`: instruction-revision digest, acked-instructions lease field, match reporting in `lease check`/`status`, and bounded one-per-digest mismatch notice.

## Traceability

- PRD: DW-010 (durable recovery and leadership handover), DW-024 (observability and control).
- ADR: ADR-040 (architect failover / lease); ADR-036 (OpenSpec workflow); ADR-039 (development operations). No ADR is edited by this change.
- Programme: MASTER-PROGRAMME MM-02; task R-B04 in `docs/planning/MASTER-PROGRAMME.md` line 14.
- GitHub issue: none yet (recorded by the architect on integration).
- EXECUTION.md scenarios: continuity / leadership handover (simulated quota exhaustion transfers leadership) — the activation path exercised by that scenario gains the instruction-revision acknowledgement.

## Impact

- `scripts/ops/devweft_watchdog.py` (digest helpers, `instructions digest` command, `lease ack --instructions`, `acked_instructions` field, `lease check`/`status` reporting, one-per-digest mismatch notice in `assess`/`check`).
- `scripts/ops/test_devweft_watchdog.py` (new R-B04 tests; baseline 219).
- `docs/operations/ARCHITECT-HANDOVER.md` (activation protocol section), `AGENTS.md` (one pointer line).
- Stdlib only; no new dependency, no config change, no fleet change.

## Out of scope

- Editing any ADR, PROJECT-STATUS, SESSION-HANDOVER, MASTER-PROGRAMME or ROADMAP.
- Failing over, revoking, or fencing a holder solely on instruction mismatch.
- Sending notices by keypress/type, messaging architect sessions directly, or touching the live watchdog/lease.
- Recording the digest on any lease write other than `lease ack --instructions`.

## Owner approval

None required: no new dependency, spend, install, ADR change, or protected GitHub setting. Routine proposal under the continuous-development mandate (ADR-036).
