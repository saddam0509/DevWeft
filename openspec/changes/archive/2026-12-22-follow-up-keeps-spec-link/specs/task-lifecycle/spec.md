## ADDED Requirements

### Requirement: Follow-up tasks keep the spec link

A follow-up created by `retry` or `request-changes` SHALL carry the same `changeName` and `specItemId` as the task it replaces and SHALL NOT append a new tasks.md line, so completing the follow-up ticks the original line. (R-U03b)

#### Scenario: Request-changes follow-up stays linked

- **WHEN** the owner requests changes on a linked task awaiting review
- **THEN** the follow-up has the same `changeName` and `specItemId`, and the change's tasks.md still holds exactly one line for the work
