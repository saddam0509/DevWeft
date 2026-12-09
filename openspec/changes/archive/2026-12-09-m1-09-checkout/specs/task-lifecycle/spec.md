## MODIFIED Requirements

### Requirement: Per-task checkout
The system SHALL create one `git clone --shared` checkout per task on branch `task/<id>-<slug>`, mount the main object store read-only and the clone writable inside the worker sandbox, and clean up the checkout (and its alternates) when the task reaches a terminal state, never running `git gc --prune` on the main repository while clones borrow its objects. (ADR-022; PRD DW-014)

#### Scenario: Checkout created on lease
- **WHEN** a task moves to `leased`
- **THEN** a shared clone exists at `<data>/checkouts/<project>/<task>` on branch `task/<id>-<slug>` with the main object store bound read-only

#### Scenario: Cleanup leaves main untouched
- **WHEN** a task reaches `failed`, `rejected` or `approved-merge`
- **THEN** the task checkout is removed and no main ref or object is modified

#### Scenario: Provider returns the sandbox mount paths
- **WHEN** the checkout provider creates a checkout for a task
- **THEN** it returns the clone path as the only writable mount and the main object store path (`<repo>/.git/objects`, or `<repo>/objects` for a bare repo) as the only read-only mount

#### Scenario: Existing task branch and checkout are reused on resume
- **WHEN** a task is leased again after `blocked`, `retryable` or `checkpointed` and its checkout already exists
- **THEN** the provider returns the existing clone on its task branch without re-cloning or losing committed worker work

#### Scenario: A commit in the clone does not move main
- **WHEN** a worker commits on the task branch inside the shared clone
- **THEN** the commit exists in the clone and the main repository's `main` ref is unchanged

#### Scenario: Invalid task id, project id or slug is refused before git runs
- **WHEN** a task id, project id or slug contains a path separator, `..`, or other characters outside the slug pattern
- **THEN** creation is refused with an error and no git command runs and no directory is created

#### Scenario: Removal is idempotent and touches only the clone
- **WHEN** a checkout is removed twice
- **THEN** the second removal succeeds as a no-op, the clone directory is gone, and the main repository's refs and objects are unchanged, with no `git gc --prune` run on it
