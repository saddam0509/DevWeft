## MODIFIED Requirements

### Requirement: Controller crash restart reconciliation
Before dispatch, the scheduler SHALL reconcile persisted leases and attempts. It SHALL record confirmed worker loss, release the exact lease, retain checkout and checkpoint evidence, and return the task to `ready` for a new fencing token. Reconciliation SHALL be atomic and idempotent. (ADR-017; EXECUTION scenario 9; PRD DW-010)

#### Scenario: Crash reconciliation
- **WHEN** the controller restarts and finds an open lease whose owner process is gone
- **THEN** the lease is released, the task returns to `ready` with a new fencing token, and the checkout and checkpoints are kept for resume

#### Scenario: Reconciliation does not repeat after a second restart
- **WHEN** the controller restarts twice against the same reconciled interrupted attempt
- **THEN** the attempt has one interruption event and at most one current lease, with the preserved checkpoint available

#### Scenario: Ambiguous worker identity cannot trigger parallel execution
- **WHEN** the controller cannot safely establish whether the old worker is still active
- **THEN** the controller records the ambiguity, retains the checkpoint and checkout, and starts no second worker in that checkout

### Requirement: Stale-writer refusal
The controller SHALL check the current live lease and apply any fenced store mutation in one transaction, including worker MCP calls. It SHALL refuse any stale writer, count the refusal and record a `stale-writer` event. Lease acquisition SHALL use compare-and-set. (ADR-017; ADR-018)

#### Scenario: Stale token write refusal
- **WHEN** a store write or MCP call carries a fencing token older than the current lease token for the task
- **THEN** the write is refused and an events row records the refusal

#### Scenario: Refusal is counted
- **WHEN** a fenced write is refused for a stale, released or expired token
- **THEN** the store's refused-write counter increases by one and the write has no other effect

#### Scenario: Current token passes the guard
- **WHEN** a fenced write carries the task's current live lease token
- **THEN** the write proceeds and the refusal counter is unchanged
