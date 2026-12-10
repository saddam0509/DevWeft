## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Leadership stale refusal

The controller SHALL refuse a leadership write carrying a stale, released or expired leadership token, count the refusal and record a `stale-writer` event, changing no other state (DW-010; ADR-017).

#### Scenario: Former leader write is refused

- **WHEN** a former leader attempts a leadership-guarded write with its old token after handover
- **THEN** the write is refused, the refusal counter increases by one, a `stale-writer` event is recorded, and no state changes

#### Scenario: Current leader token passes

- **WHEN** a leadership-guarded write carries the project's current leadership token
- **THEN** the write proceeds and the refusal counter is unchanged
