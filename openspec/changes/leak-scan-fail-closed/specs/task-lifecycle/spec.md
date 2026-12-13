## MODIFIED Requirements

### Requirement: A secret in the branch diff refuses completion with secret-detected
Before `running → awaiting-review`, the controller SHALL scan the task branch diff for exact vault secrets and known key patterns (`sk-…`, `AIza…`, `ghp_…`, `xox…`). A hit SHALL refuse the transition: status stays `running`, a `transition-refused` event records reason `secret-detected` naming only file and line, and the refusal SHALL NOT contain the secret. When the branch diff cannot be scanned — the checkout is missing, the base ref is absent, git fails or throws, the project's repository is unknown, or the checkout's `.git` entry fails pointer validation before any host git runs — the controller SHALL likewise refuse the transition (fail closed): status stays `running`, no reviews row is created, a `transition-refused` event records reason `leak-scan-unavailable` with the concrete cause, and neither the event nor the refusal SHALL contain a secret value or diff output. Only a completed scan with no findings SHALL allow completion to proceed. (ADR-041 decision 2; ADR-014, DW-023)

#### Scenario: Vault secret in the diff blocks review
- **WHEN** a worker calls `task_complete` and the branch diff contains an exact vault secret
- **THEN** the task stays `running`, a `transition-refused` event records reason `secret-detected` naming only the file and line (no secret value), and no reviews row is created

#### Scenario: Known key pattern in the diff blocks review
- **WHEN** a worker calls `task_complete` and the branch diff contains a `sk-…` shaped token that is not a vault secret
- **THEN** the transition is refused with reason `secret-detected`, naming file and line only

#### Scenario: Clean diff completes normally
- **WHEN** a worker calls `task_complete` and the branch diff contains no vault secret and no known pattern
- **THEN** the task moves to `awaiting-review` and a reviews row is queued, exactly as before

#### Scenario: Missing checkout refuses completion as scan unavailable
- **WHEN** a worker calls `task_complete` and the task checkout does not exist
- **THEN** the task stays `running`, no reviews row is created, and a `transition-refused` event records reason `leak-scan-unavailable` naming the missing checkout as the cause

#### Scenario: Git failure refuses completion as scan unavailable
- **WHEN** a worker calls `task_complete` and the diff command fails or throws (broken checkout, unreadable ref, runner error)
- **THEN** the task stays `running`, no reviews row is created, and a `transition-refused` event records reason `leak-scan-unavailable` naming the git failure as the cause without quoting diff output or any secret

#### Scenario: Tampered checkout pointer refuses completion as scan unavailable
- **WHEN** a worker calls `task_complete` and the checkout's `.git` entry fails the pointer validation (#114) that runs before any host git
- **THEN** the task stays `running`, no reviews row is created, no host git runs on the invalid checkout, and a `transition-refused` event records reason `leak-scan-unavailable` naming the pointer validation failure as the cause

#### Scenario: Absent base ref refuses completion as scan unavailable
- **WHEN** a worker calls `task_complete` and the task has no recorded base ref to diff against, and the merge-base fallback against the repository HEAD also fails
- **THEN** the task stays `running`, no reviews row is created, and a `transition-refused` event records reason `leak-scan-unavailable` naming the absent base ref as the cause

#### Scenario: Task created without an explicit base ref completes when the diff is clean
- **WHEN** a task created through serve/API without an explicit base ref is completed and its branch diff (against the base commit recorded at checkout creation) contains no vault secret and no known pattern
- **THEN** the task moves to `awaiting-review` and a reviews row is queued, exactly as a task with an explicit base ref

#### Scenario: Legacy task uses the merge-base fallback
- **WHEN** a worker calls `task_complete` for a legacy task with no recorded base ref (created before recording existed) and the checkout's branch derives from the registered repository HEAD
- **THEN** the scan diffs against the merge-base of the checkout HEAD and the repository HEAD; a clean diff completes normally and a secret-bearing diff is refused with `secret-detected`
