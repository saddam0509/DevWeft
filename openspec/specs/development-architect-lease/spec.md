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
