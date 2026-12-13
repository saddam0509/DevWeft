# Proposal: ops-watchdog-held-message-surface

## Why

When Agent Manager reports a watchdog-sent activation, continuation wake-up, or other
lease message as `held` (its pane is blocked by a dialog or transcript view), the
watchdog already reconciles the state and never resends while held — but it stays
silent: the current lease holder, and any operator reading `status`, see no durable
signal that the message is stuck. The lease can therefore stall invisibly (for
example an unacked activation whose message is held) until its ack deadline expires.
This extends the existing durable-notification behaviour so held deliveries become
an architect-visible finding while the message stays parked, never a duplicate send.

## What Changes

- Refresh every tracked watchdog delivery (activation/standby/handback-request/probe
  `lease_message_ids` and the persisted continuation wake-up) through
  `agent-manager message-status` before each assessment, so a message that becomes
  `held` after its first observation is recorded in durable watchdog state.
- Surface each still-`held` tracked delivery as a `held-delivery` finding for the
  current lease holder, naming the affected session, the queued message id, the
  delivery key/kind, and the held reason when Agent Manager supplies one — through
  the existing findings/notification path plus a `held_deliveries` status field,
  not only a log line.
- Never resend, answer, or otherwise act on a dialog while a delivery is `held`:
  the persisted dedupe key still guards the original send (activation/continuation
  semantics unchanged).
- Do not send a notification to the very session whose pane holds the message
  (that send could only queue behind the same dialog); surface the finding to the
  holder instead, and record the refusal.
- Clear each held finding automatically when the delivery leaves `held`
  (`delivered`/`answered`/`dropped`): the `held_deliveries` status list empties
  and the finding stops waking. Transient `held` reports do not spam the holder —
  surfacing requires the parked condition to persist for a short dwell or an acked
  holder (see design).
- Keep the held verdict honest when Agent Manager cannot prove it: a refresh that
  could not reach the manager (`unknown`) neither creates nor clears a held
  finding, and a held record with no usable message id is still surfaced with the
  session + delivery key.

## Capabilities

### New Capabilities

None. This change modifies the existing `development-architect-lease` capability only.

### Modified Capabilities

- `development-architect-lease`: held `message-status` deliveries for tracked
  activation/continuation/lease messages produce a durable, holder-visible
  finding (and `status` field) instead of only an internal wait, with no resend
  while held and automatic clearing on release (ADR-039, ADR-040).

## Traceability

- PRD: DW-009 (independent execution continues while architects surface blockers),
  DW-010 (durable recovery and leadership handover), DW-024 (observability of
  quotas and stalled work) — `docs/requirements/PRD.md`.
- ADRs: ADR-039 (development operations: queue, lease, alert only the acknowledged
  holder), ADR-040 (architect lease file, deterministic failover/handback, ack
  deadlines). No ADR is amended; no ADR conflict is introduced.
- Master programme: R-B03 / MM-03 residual (this IMPL task `eeb65f12`).
- GitHub issue: none required (AM task `eeb65f12`).
- EXECUTION.md scenarios: none directly; this is development-operations
  hardening under ADR-039/ADR-040, traced to DW-009/DW-010/DW-024 above. (No
  `EXECUTION.md` scenario ids are claimed.)

## Out of scope

- No change to acknowledgement-deadline failover, to which delivery states are
  terminal (`held` stays non-terminal), or to the continuation condition
  fingerprint/dedupe semantics.
- No answering of approvals/dialogs, no session revive/kill changes, no Agent
  Manager database writes, and no new `agent-manager` calls beyond the existing
  read-only `message-status`.
- No new dependency, spend, install, or GitHub-settings change; the watchdog
  stays a deterministic zero-token path (stdlib only, no LLM/network calls
  beyond the manager CLI it already uses).
- No changes to `packages/devweft` or `packages/web`, and no edits to living
  `openspec/specs/` (the architect archives).

## Owner approval required

None. The watchdog behaviour is already approved under ADR-039/ADR-040 and the
standing continuous-development mandate; this change adds only observability of
an existing delivery state.
