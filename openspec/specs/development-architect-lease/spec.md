# development-architect-lease Specification

## Purpose

Development-time architect lease CLI for the DevWeft watchdog (ADR-040): cooperative leadership transfer must leave a resolvable, eligible Agent Manager session as holder without bypassing Git guards or rewriting Agent Manager state.

## Requirements

### Requirement: Cooperative handover writes a real holder ID

The cooperative `lease handover --to <roster-name>` command SHALL resolve the target's current Agent Manager session ID, write that ID as `holder`, write the roster name as `holder_name`, increment `epoch`, set `acked_epoch` to the previous epoch, and record history with non-null `to` and `to_name` (ADR-040).

#### Scenario: Successful handover to a live backup

- **WHEN** the current lease holder runs handover targeting an eligible roster name that maps to exactly one live non-archived Agent Manager session
- **AND** the integration worktree has no merge in progress and is clean
- **AND** the holder holds no in-progress REVIEW claim
- **THEN** the lease file is updated atomically with that session ID as `holder`, a new epoch, and history `to` equal to that ID
- **AND** an activation message is delivered to the new holder and a standby notice to the previous holder

#### Scenario: Invalid roster target is refused without write

- **WHEN** handover targets a name that is not in the configured architect roster
- **THEN** the command exits non-zero and the lease file is unchanged

#### Scenario: Missing or ambiguous target session is refused without write

- **WHEN** handover targets a roster name with zero matching non-archived sessions, or more than one live matching session
- **THEN** the command exits non-zero and the lease file is unchanged

#### Scenario: Unsafe checkpoint blocks handover

- **WHEN** a merge is in progress in the integration worktree, the integration worktree is dirty, or the current holder owns an in-progress REVIEW claim
- **THEN** the command exits non-zero and the lease file is unchanged

#### Scenario: Non-holder cannot handover

- **WHEN** a session that is not the lease `holder` runs handover
- **THEN** the command exits non-zero and the lease file is unchanged

#### Scenario: Unacked handover remains pending acknowledgement

- **WHEN** handover succeeds
- **THEN** `acked_epoch` is strictly less than the new `epoch` until the new holder runs `lease ack`
- **AND** the existing ack-timeout failover path remains responsible for recovery if acknowledgement never arrives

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

### Requirement: Native Codex allocation stays within the subscription

The architectural workflow SHALL use deterministic tools first, the approved free OpenCode route for routine implementation, and bounded native Codex delegation only for verified account models at sufficient reasoning effort. It SHALL preserve the leader session and avoid paid fallback (ADR-039, ADR-040).

#### Scenario: Verified model and scope

- **WHEN** a Codex specialist is needed and its model is available under the existing allowance
- **THEN** the architect uses the named project role with its explicit model, effort and bounded context

#### Scenario: Native model unavailable

- **WHEN** the role model or allowance is unavailable
- **THEN** the architect retains the current verified session or delegates within the approved free route without automatic tier escalation
