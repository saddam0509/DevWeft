## MODIFIED Requirements

### Requirement: Leadership lease expiry and restart

The system SHALL expire an unrenewed leadership lease and reconcile it on controller restart like task leases, so a crashed leader cannot block leadership (ADR-017; DW-010).

#### Scenario: Lease expiry transfers leadership

- **WHEN** the leader process crashes and does not renew, so the lease expires
- **THEN** the next eligible candidate acquires the lease with a new token, and `leadership.transferred` records reason `lease-expired`

#### Scenario: Expired token writes are refused

- **WHEN** the old holder writes with its expired token
- **THEN** the write is refused under the stale-writer rule in `controller-recovery` and no state changes

#### Scenario: Restart reconciles the leadership lease

- **WHEN** the controller restarts
- **THEN** the leadership lease is kept if unexpired and the holder is eligible, otherwise leadership is handed over or the vacancy is recorded

#### Scenario: Live holder renews in place without churn (F8)

- **WHEN** the current holder is still live and eligible and reconcile runs before its lease expiry
- **THEN** the lease renews in place with the same fencing token and no `leadership.transferred` event is recorded

#### Scenario: Renewals at the interval keep one epoch over many TTLs (F8)

- **WHEN** reconcile renews a live holder repeatedly at the renewal interval across ten TTL durations under a fake clock
- **THEN** the fencing token never changes and no transfer history row is written
