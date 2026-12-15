# task-lifecycle delta — task ↔ OpenSpec synchronisation

## MODIFIED Requirements

### Requirement: Task contract
The system SHALL keep one tasks row per task: id, project_id, source requirement, objective, in/out scope, dependencies, acceptance criteria, expected tests and evidence, selected skills, branch, cost ceiling, status and attempt, plus `changeName` (required on manual create) and `specItemId`; a manual create appends its line to that change's `tasks.md` or creates the change first. (PRD DW-009, DW-024, DW-004; ADR-014)

#### Scenario: Architect plans a task in draft state
- **WHEN** the architect submits a task with objective and acceptance criteria for a project
- **THEN** the store gains a tasks row with status `draft`, that project's `project_id` and a stable task id, and no lease row exists for it

#### Scenario: Incomplete draft stays out of the scheduler
- **WHEN** a draft task lacks its objective or acceptance criteria
- **THEN** the scheduler never moves it to `ready` and writes no events row for it

#### Scenario: Task carries its change link
- **WHEN** a task is created with `changeName` and `specItemId`
- **THEN** its tasks row records both values, and its line exists in that change's `tasks.md` with the same `specItemId`

#### Scenario: Manual create with a new change name
- **WHEN** a task is created manually with a `changeName` whose folder does not exist
- **THEN** the change is created (proposal stub plus `tasks.md`) and the task's line is appended and checked against its initial `draft` status

## ADDED Requirements

### Requirement: Every task belongs to a change; standalone is warned
Every task SHALL belong to an OpenSpec change in its project's repository: `changeName` is REQUIRED on every manual create (Web dialog, TUI, CLI, API) and `specItemId` is the stable id of its line in that change's `tasks.md`. Only migration-era rows are standalone; the one-time `devweft spec link` SHALL assign each a change or a generated 'legacy-tasks' change. (PRD DW-004, DW-009; ADR-036)

#### Scenario: Linked task names its change and line
- **WHEN** a task has `changeName` and `specItemId`
- **THEN** the link identifies the change folder under `openspec/changes/` and the line `tasks.md#<specItemId>` in its `tasks.md`

#### Scenario: Create without changeName is refused
- **WHEN** any manual create (Web dialog, TUI, CLI or API) omits `changeName`
- **THEN** the create is refused with an error, no task row is written and no file is touched

#### Scenario: Legacy standalone task shows one clearly visible warning
- **WHEN** a migration-era task has no `changeName`
- **THEN** every view of that task shows one clearly visible warning that it belongs to no OpenSpec change, and its status still changes normally

#### Scenario: devweft spec link migrates legacy tasks
- **WHEN** the one-time `devweft spec link` runs
- **THEN** each standalone task is assigned its chosen change or the generated 'legacy-tasks' change, leaving zero standalone tasks

### Requirement: Manual creation appends to tasks.md or creates the change
When a task is created manually (Web dialog, TUI, CLI or API) the system SHALL append its line (with a stable `specItemId`) to its `changeName`'s `tasks.md`, or first create the change (proposal stub plus `tasks.md`); `changeName` SHALL match ^[a-z0-9][a-z0-9-]*$ with no '..' or '/' and resolve (realpath) inside the project root. (PRD DW-004, DW-015; ADR-036)

#### Scenario: Manual create appends to an existing change
- **WHEN** a user creates a task manually naming an existing change
- **THEN** exactly one new line carrying the task's `specItemId` exists in that change's `tasks.md`, and the task row records the link

#### Scenario: Manual create creates a missing change
- **WHEN** a user creates a task manually naming a change that does not exist
- **THEN** the change folder with a proposal stub and `tasks.md` exists, the task's line is in `tasks.md`, and the task row records the link

#### Scenario: Explicit change name beats a guessed one
- **WHEN** a task title contains a change-shaped token and the user chose a different `changeName`
- **THEN** the chosen change receives the line and the guessed change is untouched

#### Scenario: Invalid changeName is refused
- **WHEN** `changeName` is `../escape`, `a/b` or `Upper`
- **THEN** the create is refused, no task row is written and no file is touched

#### Scenario: changeName escaping the project root is refused
- **WHEN** the `changeName` folder's realpath resolves outside the project root (for example via a symlink)
- **THEN** the create is refused, no task row is written and no file outside the root is touched

### Requirement: Checkbox follows the task's completed states
A spec item's checkbox SHALL be ticked only when its task is `integrated` or `approved-merge`; `reviewed` does not tick, `failed` stays unticked with an inline `<!-- failed: <task-id> -->` annotation, and every other status stays unticked. A hand tick in `tasks.md` SHALL reach the store as an owner-confirmed, audited `task-complete`. (PRD DW-004, DW-009; ADR-036)

#### Scenario: Only integrated and approved-merge tick
- **WHEN** a task reaches `integrated` or `approved-merge`
- **THEN** its `tasks.md` line is `- [x]`, while reaching `reviewed` leaves it `- [ ]`

#### Scenario: Failed stays unticked with an annotation
- **WHEN** a task reaches `failed`
- **THEN** its line stays `- [ ]` and carries `<!-- failed: <task-id> -->` inline

#### Scenario: Hand tick becomes owner-confirmed completion
- **WHEN** the owner ticks a line by hand and confirms the sync
- **THEN** the store records an audited `task-complete` for that task and the line stays ticked

### Requirement: Conflict rules — git for text, store for status
Git SHALL be the source of truth for spec text and the store SHALL be the source of truth for runtime status. `tasks.md` writes SHALL be git commits on the project's configured integration branch — never silent working-tree edits — refused when the tree is dirty and written atomically under a lock; a store↔file disagreement MUST be surfaced to the owner, never silently reverted. (PRD DW-004, DW-010; ADR-036)

#### Scenario: Store cannot accept a hand tick
- **WHEN** a hand tick asks to complete a task that is still running
- **THEN** sync surfaces a sync conflict to the owner and neither the file nor the task's status changes

#### Scenario: Write commits on the integration branch
- **WHEN** sync writes a `tasks.md` change
- **THEN** it lands as a git commit on the project's configured integration branch, and no silent working-tree edit is made

#### Scenario: Dirty tree is refused
- **WHEN** the project working tree is dirty
- **THEN** the write is refused, nothing is committed and no status changes

#### Scenario: Concurrent writes are serialised
- **WHEN** two syncs race to write the same change
- **THEN** one commits atomically under the lock and the other reports lock contention, changing nothing

#### Scenario: Git conflict never changes a status
- **WHEN** `tasks.md` has a git merge conflict
- **THEN** no task status changes, and sync reports the conflicted file instead of rewriting it

### Requirement: Sync is explicit; watcher is optional and off by default
Specification↔task synchronisation SHALL run only on explicit request (the `devweft spec sync` command or an API refresh), and SHALL NOT start a file watcher by default; a per-project watcher, when enabled, SHALL follow the archived-change rule. (PRD DW-004; ADR-018, ADR-036)

#### Scenario: No watcher runs by default
- **WHEN** the server starts with no watcher configured
- **THEN** no file watcher runs and `tasks.md` is neither read nor written until an explicit sync

#### Scenario: Explicit sync rewrites checkboxes from the store
- **WHEN** a user runs `devweft spec sync` (or the API refresh) for a change
- **THEN** completed tasks' lines are ticked, hand ticks awaiting owner confirmation are surfaced as conflicts, and counts are reported

### Requirement: Archived changes keep their links
A task linked to an archived change SHALL keep its link, and the archived `tasks.md` MUST stay a one-line-per-task record: ticking a completed task remains a single-line edit, while new progress on an archived-linked task MUST be refused. (PRD DW-004; ADR-036)

#### Scenario: Archived task keeps its link and one-line record
- **WHEN** a task's change is moved under `openspec/changes/archive/`
- **THEN** the task still names that change, its line still ticks as a single-line edit in the archived `tasks.md`, and no line is added or removed

#### Scenario: No new progress while archived
- **WHEN** a task linked to an archived change is asked to advance
- **THEN** the transition is refused with the archived reason and the status is unchanged

### Requirement: Duplicate-safe specItemId reuse
A `specItemId` already present in a change's `tasks.md` SHALL be reused for the same task and MUST never be duplicated: re-running a manual create or a sync with an existing id appends nothing and MUST report the existing line. (PRD DW-004; ADR-017)

#### Scenario: Re-creating with an existing specItemId appends nothing
- **WHEN** a manual create or sync runs with a `specItemId` already in that `tasks.md`
- **THEN** the file gains no duplicate line and the existing line is reported
