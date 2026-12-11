# device-profile Specification

## ADDED Requirements

### Requirement: Load cap uses hysteresis and never starves dispatch
The load-based concurrency cap SHALL engage only after load per CPU stays at or above the high threshold (default 0.9) for a sustained window (default 30 s), and release only after it stays below the low threshold (default 0.75) for the same window; thresholds, window and clock SHALL be injectable. While engaged the effective cap SHALL allow at least 1 running attempt, and `concurrency-changed` SHALL record only actual changes, once per change. (DW-016; DW-021; ADR-023)

#### Scenario: Oscillating load inside the window produces no cap change
- **WHEN** load per CPU oscillates around the high threshold without staying at or above it for the full window
- **THEN** the load cap neither engages nor releases, the effective worker count is unchanged, and no `concurrency-changed` event is recorded

#### Scenario: Sustained high load lowers the cap once
- **WHEN** load per CPU stays at or above the high threshold for the full window
- **THEN** the load cap engages exactly once, the effective cap falls to the running count, and a single `concurrency-changed` event records the change

#### Scenario: The cap never falls below one running attempt
- **WHEN** the load cap is engaged and no attempts are running
- **THEN** the effective cap is 1, so one attempt still leases and work progresses on a busy machine

#### Scenario: Sustained low load raises the cap once
- **WHEN** the load cap is engaged and load per CPU then stays below the low threshold for the full window
- **THEN** the load cap releases exactly once, the effective cap returns to the other bounds, and a single `concurrency-changed` event records the change
