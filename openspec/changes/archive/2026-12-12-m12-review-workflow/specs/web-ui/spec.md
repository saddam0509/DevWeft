## ADDED Requirements

### Requirement: Review controls reflect supported actions

Web and terminal clients SHALL expose supported local review verdicts and eligible local integration to authorised users with explicit confirmation. Protected merge SHALL remain fenced and SHALL be clearly distinguished from local integration (ADR-019, ADR-020, ADR-028, ADR-041).

#### Scenario: Human submits a local review

- **WHEN** an authorised user confirms a review verdict
- **THEN** the client sends one supported command and shows the actual result

#### Scenario: Protected merge is unavailable

- **WHEN** protected merge cannot be authorised
- **THEN** the client communicates that boundary without sending an invalid approval command
