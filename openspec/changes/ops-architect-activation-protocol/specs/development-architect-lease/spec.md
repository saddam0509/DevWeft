# development-architect-lease delta (ops-architect-activation-protocol)

## ADDED Requirements

### Requirement: Instruction revision digest

The watchdog SHALL compute a deterministic sha256 digest over `AGENTS.md`, `docs/planning/MASTER-PROGRAMME.md`, `docs/operations/ARCHITECT-HANDOVER.md`, and `docs/operations/WORKER-PROCEDURE.md` in that fixed order, where each file contributes its relative path and file bytes (DW-010, ADR-040).

#### Scenario: Digest is stable and order-fixed

- **WHEN** `instructions digest` runs twice on an unchanged tree
- **THEN** both runs print the identical aggregate digest
- **AND** each of the four files is listed with its own sha256

#### Scenario: Digest changes when any listed file changes

- **WHEN** any one of the four listed files changes by one byte
- **THEN** the aggregate digest differs from the digest of the unchanged tree
- **AND** only that file's per-file hash differs

### Requirement: Instructions digest command is read-only

`python3 scripts/ops/devweft_watchdog.py instructions digest` SHALL print the aggregate digest and per-file hashes without writing the lease file, watchdog state, or any Agent Manager record (DW-024, ADR-040).

#### Scenario: Digest command writes nothing

- **WHEN** `instructions digest` runs against a scratch watchdog home
- **THEN** no lease file is created or modified
- **AND** the command exits 0

### Requirement: Lease ack records acknowledged instructions

`lease ack --instructions <digest>` SHALL record lease field `acked_instructions` equal to the supplied digest alongside `acked_epoch`; `lease ack` without the argument SHALL leave `acked_instructions` unset (ADR-040, DW-010).

#### Scenario: Ack with instructions records the digest

- **WHEN** the current holder runs `lease ack --instructions <current-digest>`
- **THEN** the lease file contains `acked_instructions` equal to that digest
- **AND** `acked_epoch` equals the current epoch

#### Scenario: Legacy ack without instructions still works

- **WHEN** the current holder runs `lease ack` with no `--instructions` argument
- **THEN** the ack succeeds and `acked_epoch` equals the current epoch
- **AND** `acked_instructions` remains unset or null

### Requirement: Lease check and status report instruction match

For the current holder, `lease check` and `status` SHALL report whether `acked_instructions` matches the current tree digest: `matched`, `mismatch`, or `not acknowledged` when no digest was acked (DW-024, ADR-040).

#### Scenario: Matching ack is reported as matched

- **WHEN** the holder acked the current digest and no listed file has changed
- **THEN** `lease check` for the holder reports instructions matched
- **AND** `status` reports the same state for the lease holder

#### Scenario: Legacy ack is reported but not punished

- **WHEN** the holder acked without `--instructions`
- **THEN** `lease check` and `status` report `instructions: not acknowledged`
- **AND** the holder keeps full architect authority with no failover, revocation, or fencing on that ground alone

#### Scenario: Stale ack is reported as mismatch

- **WHEN** the holder acked a digest and a listed file has since changed
- **THEN** `lease check` and `status` report instructions mismatch naming the changed files

### Requirement: Bounded mismatch notice, never failover

On a digest mismatch the watchdog SHALL send the holder exactly one bounded notice per new digest through the existing queued notify path with no keys, text "instructions changed since your ack: re-read <changed files> and re-ack"; mismatch alone SHALL NOT fail over, revoke, or fence the lease (ADR-040, DW-010, DW-024).

#### Scenario: Exactly one notice per new digest

- **WHEN** the holder's acked digest differs from the current tree digest and the watchdog assesses repeatedly
- **THEN** exactly one mismatch notice is queued to the holder for that new digest
- **AND** no further notice is sent for the same digest on later passes

#### Scenario: Mismatch never fails over

- **WHEN** the holder's acked digest differs from the current tree digest and the holder is otherwise healthy
- **THEN** no transfer, handback, freeze, or no-architect action is planned for the holder on mismatch grounds
- **AND** the lease epoch and holder are unchanged

#### Scenario: Re-ack clears the mismatch

- **WHEN** the holder runs `lease ack --instructions <current-digest>` after a mismatch notice
- **THEN** `lease check` and `status` report instructions matched
- **AND** no further mismatch notice is sent for that digest
