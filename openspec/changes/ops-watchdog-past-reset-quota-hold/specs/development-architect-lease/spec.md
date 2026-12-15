# Spec Delta: development-architect-lease

## ADDED Requirements

### Requirement: Active lease hold fences voluntary handback

While a lease `hold_until` timestamp is in the future, the watchdog SHALL NOT plan voluntary `handback-pending`, `handback-request`, or `handback` actions, and SHALL NOT plan involuntary failover transfers away from the holder. Planner output SHALL be a no-op with reason `hold` (ADR-040, DW-010). Owner-directed holds (for example weekly-limit periods) take precedence over ordered recovery toward a higher-priority roster member.

#### Scenario: Hold blocks handback-pending toward a verified primary

- **WHEN** a backup holds an acked lease with an active `hold_until` in the future
- **AND** a higher-priority roster member is verified `available`
- **THEN** the planner SHALL emit no `handback-pending`, `handback-request`, or `handback`
- **AND** SHALL emit `{kind: nothing, reason: hold}` (or equivalent no-op)

#### Scenario: Hold blocks involuntary failover

- **WHEN** the holder would otherwise meet the confirmation window for a failed class
- **AND** `hold_until` is still in the future
- **THEN** the planner SHALL NOT emit a `transfer` away from the holder

### Requirement: Lease hold cancels in-flight handback

When the acknowledged holder runs `lease hold` with a valid future `--until`, the watchdog SHALL cancel any in-flight voluntary handback state on that lease: clear `handback-pending` back to `active`, clear handback target/ready metadata, and clear `handback_requested` (ADR-040, DW-010).

#### Scenario: Hold clears handback-pending to a stuck backup

- **WHEN** the lease state is `handback-pending` toward a roster backup
- **AND** the holder runs `lease hold --until <future ISO> --reason <text>`
- **THEN** the lease state SHALL become `active`
- **AND** `handback_target` / `handback_target_id` / `handback_ready` / `handback_requested` SHALL be cleared
- **AND** `hold_until` and the hold reason SHALL be recorded

## MODIFIED Requirements

### Requirement: Confirmed quota overrides a `working` report

The watchdog SHALL classify a roster architect with a confirmed quota episode as `quota` while the episode's deadline is still in the **future** and has not been cleared by correlated recovery evidence, even when Agent Manager reports the session as `working`. A worker message, a wake-up, or a bare `working` transition SHALL NOT clear a confirmed quota episode whose reset is still ahead. A recorded `reset_ts` that is already in the **past** SHALL NOT by itself keep the quota overlay active; classification SHALL follow the live pane/class path (and may become `available`) until a new banner opens a new episode (ADR-040, DW-010).

#### Scenario: Codex quota while Agent Manager reports working

- **WHEN** Codex has a confirmed quota episode with a recorded **future** reset
- **AND** Agent Manager reports the Codex session status as `working`
- **AND** no correlated post-reset recovery evidence exists
- **THEN** the watchdog SHALL classify the Codex architect as `quota`, not `available`
- **AND** the Codex architect SHALL NOT be eligible for failover, handback, or recovery activation on that `working` report alone

#### Scenario: Worker message does not clear confirmed quota

- **WHEN** a worker or watchdog message is delivered to a quota-classified architect with a **future** reset
- **AND** the architect subsequently reports `working`
- **THEN** the classification SHALL remain `quota` until correlated recovery evidence is recorded

#### Scenario: Confirmed quota clears only on correlated recovery

- **WHEN** the architect's reset time has passed
- **AND** a correlated probe acknowledgement (matching session ID, nonce, current epoch, ack at/after reset, unchanged banner hash, no later failure event) is recorded
- **THEN** the watchdog MAY classify the architect as `available` and preserve that verification across the epoch change caused by handback

#### Scenario: Past reset alone does not overlay quota

- **WHEN** durable quota evidence carries a `reset_ts` strictly in the past
- **AND** no new quota banner has opened a fresh episode
- **AND** `verified_ts` is absent
- **THEN** the watchdog SHALL NOT keep the quota overlay solely because of that past `reset_ts`
- **AND** SHALL NOT classify the architect as `quota` on that evidence alone

#### Scenario: Ordinary working session without quota history

- **WHEN** a roster architect with no quota history reports `working`
- **THEN** the watchdog SHALL classify it as `available` as before
