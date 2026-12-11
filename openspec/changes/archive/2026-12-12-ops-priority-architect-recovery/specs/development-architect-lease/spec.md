## ADDED Requirements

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
