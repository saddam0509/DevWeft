## ADDED Requirements

### Requirement: A secret in the branch diff refuses completion with secret-detected
Before `running → awaiting-review`, the controller SHALL scan the task branch diff for exact vault secrets and known key patterns (`sk-…`, `AIza…`, `ghp_…`, `xox…`). A hit SHALL refuse the transition: status stays `running`, a `transition-refused` event records reason `secret-detected` naming only file and line, and the refusal SHALL NOT contain the secret. (ADR-041 decision 2; ADR-014, DW-023)

#### Scenario: Vault secret in the diff blocks review
- **WHEN** a worker calls `task_complete` and the branch diff contains an exact vault secret
- **THEN** the task stays `running`, a `transition-refused` event records reason `secret-detected` naming only the file and line (no secret value), and no reviews row is created

#### Scenario: Known key pattern in the diff blocks review
- **WHEN** a worker calls `task_complete` and the branch diff contains a `sk-…` shaped token that is not a vault secret
- **THEN** the transition is refused with reason `secret-detected`, naming file and line only

#### Scenario: Clean diff completes normally
- **WHEN** a worker calls `task_complete` and the branch diff contains no vault secret and no known pattern
- **THEN** the task moves to `awaiting-review` and a reviews row is queued, exactly as before
