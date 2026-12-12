# Spec Delta — development-architect-lease

## MODIFIED Requirements

### Requirement: Ordered architect recovery and safe automatic handback

The watchdog SHALL prefer Claude, Codex and native Grok in that order. A voluntary transfer SHALL require explicit checkpoint acknowledgement and a current verified target. Availability SHALL use bounded recovery evidence after quota reset. Every activation SHALL require epoch acknowledgement. Recovery SHALL preserve existing transfer limits and lease fencing (ADR-039, ADR-040). Names recorded on a **successful** quota/context failover that established the current holder SHALL NOT be treated as failed-activation exclusions that permanently block later recovery probes of those higher-priority members within the same epoch; tried-name exclusions SHALL apply only to the relevant failed-activation / ack-timeout retry sequence for the current undelivered or unacked activation attempt.

#### Scenario: Codex recovers while the tertiary holds leadership

- **WHEN** Codex is verified available and Claude is unavailable
- **THEN** the watchdog requests a checkpoint from the current tertiary holder and transfers to Codex only after explicit readiness and fresh verification

#### Scenario: Claude recovers while a backup holds leadership

- **WHEN** Claude has verified recovery and the current backup acknowledges a safe checkpoint
- **THEN** Claude receives the new epoch and must acknowledge it

#### Scenario: Historical quota and ambiguous status

- **WHEN** the reset time has passed and a historical quota banner remains
- **THEN** the watchdog uses bounded fresh evidence to determine availability and idle alone does not verify recovery

#### Scenario: Activation is undelivered

- **WHEN** activation delivery is terminally unsuccessful or its acknowledgement deadline expires
- **THEN** the watchdog tries the next verified eligible target subject to transfer limits and deduplicates notifications

#### Scenario: All architects were unavailable

- **WHEN** a roster member later becomes verified available and the transfer limiter allows recovery
- **THEN** the watchdog activates the highest-priority verified member and requires epoch acknowledgement

#### Scenario: Target becomes unavailable after checkpoint

- **WHEN** the acknowledged target fails fresh validation before the lease transition
- **THEN** the watchdog preserves the current lease and invalidates the stale handback readiness

#### Scenario: Failed backup transfers to verified higher-priority member

- **WHEN** a backup holder is confirmed failed (`quota`, `context`, or `errored-sustained-candidate` after the confirmation window)
- **AND** a higher-priority member is verified available
- **THEN** the watchdog transfers leadership to that member without requiring a voluntary checkpoint acknowledgement from the failed holder

#### Scenario: Recovery with expired quota banner and correlated probe acknowledgement

- **WHEN** a target with quota history has an expired quota reset, is classified `quota` by the watchdog, and its Agent Manager session state is `idle` or `finished` (the two axes gate together at scripts/ops/devweft_watchdog.py:2632)
- **AND** the target returns a correlated probe acknowledgement (`lease probe-ack` with matching session ID and nonce) for the current epoch at or after the reset time
- **AND** the quota banner hash is unchanged and no later Agent Manager failure event postdates the acknowledgement
- **THEN** the watchdog classifies the target as `available` and preserves the verification across the epoch change caused by handback

#### Scenario: New quota error invalidates prior verification

- **WHEN** a previously verified target shows a new quota banner with a different signature and reset time
- **THEN** the watchdog SHALL discard the prior verification and classify the target according to the new error

#### Scenario: Epoch-9 style tried list does not block Codex recovery probes

- **WHEN** the current epoch's history includes a successful transfer from `architect-backup` (Codex) to `architect-backup-grok` whose `tried` array listed Codex
- **AND** the tertiary holds an acked active lease with `handback_requested` toward Codex
- **THEN** the planner SHALL still consider Codex eligible for bounded recovery probing / verification and SHALL NOT exclude Codex solely because it appeared in that transfer's `tried` list

### Requirement: No probe before reset

The watchdog SHALL NOT send an availability probe to a quota-history architect before that architect's own **known future** recorded reset time. When `reset_ts` is missing or unparsable, the watchdog SHALL run **independent, bounded periodic recovery verification** (subject to the same per-target per-epoch probe budget and interval) rather than permanently gating the architect. Known future deadlines SHALL continue to suppress premature probes. Probes SHALL remain bounded per target and epoch by count and interval, and a due reset SHALL make the next probe due without resetting the per-epoch budget (ADR-040, DW-010).

#### Scenario: Probe gated until own reset passes

- **WHEN** an architect has a recorded future reset deadline
- **THEN** the planner SHALL emit no probe for that architect in any pass before the deadline

#### Scenario: Missing reset does not authorise an early probe

- **WHEN** an architect is quota-classified with no recorded reset deadline
- **THEN** the watchdog SHALL NOT treat the missing deadline as unrestricted immediate availability
- **AND** SHALL NOT permanently refuse all future probes solely because `reset_ts` is null
- **AND** MAY issue a bounded recovery probe subject to per-target per-epoch budget and interval
- **AND** the verification outcome SHALL remain observable as a refusal or probe result in `status`/logs

#### Scenario: Probe budget remains bounded after reset

- **WHEN** a reset passes and a probe becomes due
- **THEN** at most one probe SHALL be outstanding per configured interval and the per-epoch probe budget SHALL still apply

## ADDED Requirements

### Requirement: Strict quota-evidence architect identity

Quota evidence lookup and `status` reporting SHALL bind records to the intended roster name and, when known, session ID. The watchdog SHALL NOT return or display another architect's legacy quota evidence (banner hash, first/last detection timestamps, or reset) under a different roster name. When contaminated or ambiguous legacy evidence is detected, the watchdog SHALL safely reconcile or drop the mismatched fields rather than cross-attributing them (ADR-040, DW-010, DW-024).

#### Scenario: No cross-architect legacy fallback when sid is absent

- **WHEN** `_quota_evidence_for_name` (or equivalent) is asked for roster name A with `sid` null/absent and no authoritative by-name record for A exists
- **THEN** it SHALL NOT return a legacy per-session record belonging to roster name B

#### Scenario: Contaminated by-name evidence is reconciled

- **WHEN** a by-name quota record for Grok carries Codex's banner hash / detection timestamps that are authoritatively owned by Codex's session
- **THEN** status for Grok SHALL NOT present those Codex-owned fields as Grok's quota episode
- **AND** Codex's authoritative record remains intact under Codex's roster name
