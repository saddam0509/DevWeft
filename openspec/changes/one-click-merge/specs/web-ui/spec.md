## ADDED Requirements

### Requirement: One-click merge into the target branch
An integrated task's merge step SHALL offer "Merge into <target>" that, after an inline confirmation, calls `POST /v1/projects/:id/merge-integration`. The controller SHALL accept only a local human principal, SHALL refuse conflicts and a checked-out target with uncommitted tracked changes without changing anything, SHALL abort a failed merge leaving the target unchanged, and on success SHALL approve every integrated task whose integration merge is now in the target.

#### Scenario: Confirmed merge approves the task
- **WHEN** a local person confirms Merge into main for an integrated task with a clean checkout
- **THEN** main contains ai/integration and the task becomes approved-merge

#### Scenario: Conflict changes nothing
- **WHEN** ai/integration conflicts with main
- **THEN** the page shows the conflict with its paths and main is unchanged

#### Scenario: Remote session refused
- **WHEN** a paired remote session calls the merge route
- **THEN** it gets 403 and the repository is unchanged
