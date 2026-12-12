# Spec Delta

## MODIFIED Requirements

### Requirement: Ordered architect recovery and safe automatic handback

The watchdog SHALL prefer Claude, Codex and Cursor/Grok in that order. A voluntary transfer SHALL require explicit checkpoint acknowledgement and a current verified target. Availability SHALL use bounded recovery evidence after quota reset. Every activation SHALL require epoch acknowledgement. Recovery SHALL preserve existing transfer limits and lease fencing (ADR-039, ADR-040).

#### Scenario: Codex recovers while Cursor holds leadership

- **WHEN** Codex is verified available and Claude is unavailable
- **THEN** the watchdog requests a checkpoint from Cursor and transfers to Codex only after explicit readiness and fresh verification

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

## ADDED Requirements

### Requirement: Durable quota-reset deadline

The watchdog SHALL anchor quota reset times to the first observation of a quota episode and SHALL NOT allow repeated polls to drift the deadline. It SHALL distinguish new errors from historical banners by tracking a hash of the banner text (ADR-040, DW-010).

#### Scenario: Relative reset time is stable across polls

- **WHEN** a quota banner states a relative reset (e.g., "resets in 45m")
- **AND** the watchdog polls the target repeatedly
- **THEN** the recorded reset time remains anchored to the episode start and does not drift forward

#### Scenario: Distinct quota errors start new episodes

- **WHEN** a target shows a second quota banner with different text and reset time
- **THEN** the watchdog SHALL record the new reset time and discard prior verification for that target

### Requirement: Correlated probe acknowledgement

The watchdog SHALL require a correlated acknowledgement for recovering a target with quota history via a probe. The acknowledgement MUST match the target's session ID and a per-probe nonce for the current epoch, and SHALL NOT confer architect authority (ADR-040, DW-010).

#### Scenario: Correlated probe acknowledgement records recovery

- **WHEN** the watchdog issues a probe to a quota-history target for the current epoch
- **AND** that exact session runs `lease probe-ack --nonce <nonce>`
- **AND** the acknowledgement time is at or after the recorded reset time
- **THEN** the watchdog SHALL record the acknowledgement and use it as evidence for availability

#### Scenario: Non-target or wrong nonce is refused

- **WHEN** a non-target session or the target with an incorrect nonce attempts `lease probe-ack`
- **THEN** the command SHALL refuse without writing and SHALL NOT mark the target recovered

#### Scenario: Probe acknowledgement does not grant authority

- **WHEN** a probed target has acknowledged its probe but is not the lease holder
- **THEN** `lease check` SHALL still refuse architect authority for that session
