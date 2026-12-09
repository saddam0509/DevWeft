# Spec Delta

## MODIFIED Requirements

### Requirement: Stale-writer refusal
The system SHALL refuse, as a stale writer, any store write or MCP call whose fencing token is not the task's current live lease token, count the refusal and append a `stale-writer` event; lease acquisition is compare-and-set, and MCP calls reuse the store's guard. (ADR-017; ADR-018)

#### Scenario: Stale token write refusal
- **WHEN** a store write or MCP call carries a fencing token older than the current lease token for the task
- **THEN** the write is refused and an events row records the refusal

#### Scenario: Refusal is counted
- **WHEN** a fenced write is refused for a stale, released or expired token
- **THEN** the store's refused-write counter increases by one and the write has no other effect

#### Scenario: Current token passes the guard
- **WHEN** a fenced write carries the task's current live lease token
- **THEN** the write proceeds and the refusal counter is unchanged
