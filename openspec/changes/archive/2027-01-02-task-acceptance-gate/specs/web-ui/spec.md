## ADDED Requirements

### Requirement: Checks and run records in the web UI
The web UI SHALL let a person review and confirm detected checks per project, show each task's run records on its detail page, and show per-model first-try pass rate and average retries (DW-024, DW-017).

#### Scenario: Blocked by checks
- **WHEN** a task is blocked with `checks-failed`
- **THEN** its detail page shows the failing check and output tail with Retry and Edit checks actions
