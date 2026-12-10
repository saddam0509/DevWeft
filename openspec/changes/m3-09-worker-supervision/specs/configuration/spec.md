## ADDED Requirements

### Requirement: stallMinutes sets the worker stall threshold
The configuration SHALL provide `stallMinutes`, a positive integer with default 15, the idle time after which a running attempt is treated as stalled. A repository file MAY only raise it, never lower it below the user value. (ADR-031; DW-005)

#### Scenario: Default stall threshold
- **WHEN** no file sets `stallMinutes`
- **THEN** the effective value is 15
