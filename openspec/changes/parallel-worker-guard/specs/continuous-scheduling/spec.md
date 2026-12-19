# Continuous scheduling delta

## ADDED Requirements

### Requirement: A declared file scope guards parallel leases

A task's in-scope text MAY name files or globs. While a task in the same project
is leased or running and claims an overlapping path, a ready task SHALL NOT be
leased. A task with no path in its scope SHALL never be blocked. The guard SHALL
use the live task row, so a task leased earlier in the same tick holds its
claim. (PRD DW-016, DW-021; ADR-023)

#### Scenario: Two tasks that claim one file do not run together

- **WHEN** two ready tasks claim `src/store/portable.ts` and the device allows at
  least two workers
- **THEN** the first leases, the second stays ready, and the second names the
  first as the holder

#### Scenario: A glob overlaps the matching file

- **WHEN** one task claims `src/store/*.ts` and another claims
  `src/store/portable.ts`
- **THEN** they are treated as overlapping

#### Scenario: Scope prose is not a claim

- **WHEN** a task's in-scope text has no path token
- **THEN** it neither blocks another task nor waits, as before

#### Scenario: The wait ends when the holder finishes

- **WHEN** the holding task completes and the waiting task is still ready
- **THEN** the next tick leases the waiting task

### Requirement: A scope wait is recorded once, with the holder

A withheld lease SHALL record one `scope-conflict` event with the holder task
id and both paths. A later tick with the same holder SHALL NOT record a second
event. The waiting task SHALL stay `ready`, not `blocked`, because the wait
ends without human action. (PRD DW-002, DW-021; ADR-017)

#### Scenario: The wait is visible

- **WHEN** an overlapping task waits
- **THEN** one event names the holder and the overlapping path

#### Scenario: A repeat tick is quiet

- **WHEN** the same overlap is still present on the next tick
- **THEN** no second event is recorded
