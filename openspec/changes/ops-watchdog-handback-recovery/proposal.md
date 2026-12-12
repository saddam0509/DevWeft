# Proposal: ops-watchdog-handback-recovery

## Why

Automatic architect handback remains defective under lease epoch 9. Codex recovered at
03:12 AM Asia/Dhaka but no recovery probe occurred while Grok held leadership. Four
independent defects were confirmed against live state and commit `db5ecc4`
(`ops-watchdog-quota-hardening`):

1. **DEPLOYMENT:** Running watchdog PID 13954 still executes the pre-restart process
   image (started before `db5ecc4`); source on disk was updated without a coordinated
   watchdog-only restart.
2. **RECOVERY EXCLUSION:** Epoch 9's successful transfer to Grok recorded
   `tried: ["architect-backup-cursor", "architect-backup", "architect-backup-grok"]`.
   `_tried_names()` / `plan_lease()` then permanently exclude Codex from recovery probes
   for the rest of the epoch — treating a prior quota failover source as a failed
   activation target.
3. **UNKNOWN RESET:** `_bounded_probe()` permanently emits `probe-gated` / `no-reset`
   when `reset_ts is None` (Codex live). Missing deadlines must use independent bounded
   periodic verification instead of a permanent gate; known future deadlines still
   suppress premature probes.
4. **CROSS-ARCHITECT EVIDENCE:** `_quota_evidence_for_name()` / status can surface
   Codex banner hash and detection timestamps under Grok when session identity is weak
   or absent. Evidence lookup and reconciliation must enforce strict architect/session
   identity.

This is a priority reliability correction. It does not redesign ADR-040, alter
OmniRoute/DSH/Agent Manager security, or substitute a manual lease transfer for
automatic recovery proof.

## What Changes

- Scope `_tried_names` (and `plan_lease` exclusions that consume it) to the **current
  failed-activation / ack-timeout retry sequence** only — never permanently exclude a
  higher-priority prior holder from later quota-recovery probing within the same epoch.
- Replace permanent `no-reset` gating with **bounded periodic recovery verification**
  when `reset_ts` is unknown/unparsable; keep hard suppression while a **known future**
  `reset_ts` has not passed.
- Enforce strict roster-name + session-id identity in quota evidence lookup; refuse to
  return another architect's legacy record; safely reconcile contaminated
  `quota_evidence_by_name` / status fields.
- Add regression tests that reproduce epoch-9 history, Codex's exact quota banner,
  missing reset deadlines, cross-architect contamination, and successful Grok→Codex
  automatic handback planning.
- After integrate: restart **only** the watchdog via the supported start path /
  systemd health timer; verify running `source_sha256` matches tip; demonstrate
  automatic Codex recovery without manual `lease handover`. Preserve active lease,
  workers, claims, and worktrees during restart.

## Capabilities

### New Capabilities

- _(none)_

### Modified Capabilities

- `development-architect-lease`: correct tried-name scope, unknown-reset probing, and
  quota-evidence identity for automatic recovery/handback.

## Out of scope

- Manual `lease handover` as a substitute for proving automatic recovery
- OmniRoute, DSH, or Agent Manager security/config changes
- Reviving Cursor as a roster architect
- Changing Claude's recorded reset (2026-12-13 15:00 Asia/Dhaka)
- Force-releasing OA-20 / REVIEW `f7f40df3`
- Public website publication

## Owner approval required

None for this change (no new dependency, spend, install, or protected GitHub setting).
Watchdog-only restart after integrate is authorised under existing ops policy.

## Traceability

- PRD: DW-010, DW-024
- ADR: ADR-039, ADR-040
- GitHub: #111
- EXECUTION.md: scenarios covering architect failover / recovery supervision
- Prior change: archive `2026-12-13-ops-watchdog-quota-hardening` (`db5ecc4`)
