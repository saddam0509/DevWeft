# Proposal: ops-watchdog-quota-hardening

## Why

The watchdog can report a Codex architect as recovering while Agent Manager still shows it
`working` on a quota-stopped turn: `classify()` returns `available` for every `working`
session (`scripts/ops/devweft_watchdog.py:255`), so a fresh quota banner, a worker message
that merely wakes the session, or a stale scrollback banner can clear a confirmed quota
without correlated post-reset evidence. Codex absolute banners such as
`try again at Dec 13th, 2026 3:12 AM` are also unhandled by the current reset parser and
banner extractor, and quota evidence is keyed by session ID, so a respawned architect loses
its deadline while the roster slot keeps the same name. This change hardens quota
classification, reset parsing, per-architect deadlines, probing, and observability without
redesigning the watchdog or the ADR-040 lease.

## What Changes

- Classify a roster architect with a confirmed quota episode as `quota` even when Agent
  Manager reports `working`, until correlated recovery evidence (post-reset probe ack or
  post-probe working observation) clears it; worker messages and bare `working` transitions
  never clear confirmed quota on their own.
- Parse Codex absolute resets (`try again at Dec 13th, 2026 3:12 AM`, ordinal suffixes,
  wrapped lines, optional explicit timezone, otherwise configured `quota_timezone`/local
  zone) and retain Claude calendar/timezone resets (`resets Dec 13, 3pm (Asia/Dhaka)`).
- Hold one independent, persistent deadline per roster name (Claude primary, Codex backup,
  native Grok tertiary) — not one shared deadline and not keyed only by transient session
  ID — anchored at first observation, surviving respawn, and never drifting on repeated
  polls.
- Gate every availability probe until that architect's own reset has passed; a missing or
  unparsable reset never authorises an early probe, and budget/interval remain bounded.
- Distinguish fresh quota banners from historical scrollback banners by banner hash,
  episode anchoring, and ordering against acknowledgement/`last_fail` evidence; an
  unchanged expired banner alone never proves recovery and never invents a new deadline.
- Require correlated recovery evidence (matching session ID + per-probe nonce + current
  epoch, ack at/after reset, unchanged banner hash, no later failure event) before a
  quota-history architect counts as `available` again; idle/finished alone never clears it.
- Suppress notifications and continuation wake-ups to an architect classified `quota`,
  `context`, `dead`, or `errored-sustained-candidate`, and to any target that is not the
  acked lease holder; log each suppression as an observable refusal.
- Keep continuation messages short and single-line (one aggregated line, bounded length),
  deduplicated per condition fingerprint and epoch, and never sent to an exhausted
  architect.
- Ensure a stale `REVIEW` claim (owner dead, quota-exhausted, or superseded) surfaces as an
  observable finding for the current holder without blocking unrelated ready `IMPL`/`REVIEW`
  work, queue eligibility, or failover planning.
- Preserve a dirty integration worktree across failover/handback: voluntary handback still
  requires a clean checkpoint, but an involuntary failover from a failed/exhausted holder
  proceeds without discarding, stashing, or committing the dirty tree, recording the dirty
  state in history/logs.
- Expose observable per-architect state in `status` (and structured logs): classification,
  reset deadline, banner hash/episode, probe budget use, last refusal reason, and recovery
  evidence (ack time/session/nonce match), so operators can tell why an architect is or is
  not eligible.
- Priority remains Claude > Codex > native Grok. Cursor stays retired: no Cursor roster
  slot, spawn, probe, activation, or delivery path is introduced or revived.

## Capabilities

### New Capabilities

None. This change modifies the existing development-architect-lease capability only.

### Modified Capabilities

- `development-architect-lease`: quota classification while `working`, Codex/Claude reset
  parsing, independent persistent per-name deadlines, no-probe-before-reset, historical
  banner handling, correlated recovery, exhausted-architect notification suppression,
  short continuations, stale-REVIEW non-blocking behaviour, dirty-tree-preserving
  failover, and observability of classifications/deadlines/refusals (ADR-039, ADR-040).

## Traceability

- PRD: DW-007 (dynamic architects, no single-model requirement), DW-009 (independent
  execution/review while architects unavailable), DW-010 (durable recovery and leadership
  handover on quota exhaustion and reset), DW-024 (observability of quotas and stalled
  work) — `docs/requirements/PRD.md`.
- ADRs: ADR-039 (development operations, queue/lease), ADR-040 (architect lease file with
  deterministic failover and handback, including the ordered-recovery amendment and the
  native-Grok tertiary cutover). No ADR is amended by this change; if implementation
  uncovers a conflict with ADR-040 §3 (`working` is always available), the IMPL task must
  stop and record it rather than silently diverge (see design.md Open Questions).
- GitHub issue: none yet (AM task `ac1ffeef` / SPEC-OPS-WATCHDOG-QUOTA).
- EXECUTION.md scenarios: none directly; this is development-operations hardening under
  ADR-039/ADR-040, traced to DW-007/DW-009/DW-010/DW-024 above. (No `EXECUTION.md` scenario
  ids are claimed.)

## Out of scope

- No watchdog redesign, no new lease authority, no Agent Manager database writes, and no
  changes to the lease file format beyond additive, backward-compatible evidence fields.
- No live quota-exhaustion tests against real Claude/Codex/Grok accounts and no paid calls;
  all verification uses deterministic fixtures (transcribed banners, fake clocks, fixture
  snapshots/panes) in `scripts/ops/test_devweft_watchdog.py`.
- No worker-implementation changes, no IMPL/REVIEW queue-semantics redesign, and no
  changes to `packages/devweft` or `packages/web`.
- Cursor remains retired; restoring a Cursor tertiary is out of scope (rollback to Cursor
  stays governed by ADR-040's recorded rollback note, not by this change).

## Owner approval required

None for drafting this change. Implementation (separate IMPL task after architect review)
requires no new dependency, spend, install, or GitHub-settings change. If the IMPL task
finds that ADR-040 §3 must be amended to classify a confirmed-quota `working` session as
`quota`, that amendment needs lead-architect/owner recording before the code lands — the
tasks below make that an explicit stop, not a silent edit.
