## MODIFIED Requirements

### Requirement: Account state gates eligibility
The system SHALL report `signed-out` when the candidate's account is present and not signed in, and `limit-paused` while `account.pausedUntil` is greater than `ctx.now`; an expired pause SHALL NOT block eligibility; an absent account SHALL NOT by itself produce an account reason (ADR-021; DW-006, DW-010).

#### Scenario: Signed-out account is excluded
- **WHEN** `candidate.account.signedIn` is false
- **THEN** reasons include `signed-out`

#### Scenario: Limit-paused account is excluded
- **WHEN** `account.pausedUntil` is after `ctx.now`
- **THEN** reasons include `limit-paused`

#### Scenario: Expired pause is eligible
- **WHEN** `account.pausedUntil` is at or before `ctx.now`
- **THEN** `limit-paused` does not appear

#### Scenario: Absent account produces no account reason
- **WHEN** `candidate.account` is undefined and every other check passes
- **THEN** neither `signed-out` nor `limit-paused` appears

#### Scenario: Stored pause joins into the candidate unchanged
- **WHEN** an account has a `limit_pauses` row and is otherwise eligible
- **THEN** the joined `pausedUntil` is the stored value, and eligibility reports `limit-paused` exactly while it is after `ctx.now`
