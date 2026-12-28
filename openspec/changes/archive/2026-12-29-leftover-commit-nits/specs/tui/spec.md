## ADDED Requirements

### Requirement: TUI one-click merge names skipped tasks
After a one-click merge, the TUI SHALL report the merge and the number of approved tasks, and when the response lists `skipped` tasks it SHALL name them and the first reason, as the web merge step does. (ADR-028; DW-003)

#### Scenario: Merged task left unapproved is named
- **WHEN** the merge succeeds and the response lists task `b` in `skipped` with reason `illegal-transition`
- **THEN** the toast reads that the merge happened and names `b` as not approved with that reason
