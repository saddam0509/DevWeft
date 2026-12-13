## ADDED Requirements

### Requirement: Task detail carries the task contract

`GET /v1/tasks/:id` SHALL include title, objective, scopeIn, scopeOut, acceptanceCriteria, expectedTests and branch from the stored task row, each null when absent, so a reviewer can see what the task asked for. (DW-003; MM-14).

#### Scenario: Contract returned
- **WHEN** an admitted read-scope client requests a task that has a recorded contract
- **THEN** the response carries those fields, and null for any that are absent

### Requirement: Task diff comes from the task branch

When no checkpoint diff is recorded, `GET /v1/tasks/:id/diff` SHALL return the git diff of the task checkout branch against the project target branch, capped at 512 KiB, and SHALL report `source` as checkpoint, git or none. The checkout path SHALL stay inside the checkouts root and git SHALL run without a shell. (DW-003, DW-022; MM-14).

#### Scenario: Branch diff
- **WHEN** the task branch has commits beyond the target branch and no checkpoint diff exists
- **THEN** the response carries that diff with source git

#### Scenario: Unavailable checkout
- **WHEN** the checkout is missing or escapes the checkouts root
- **THEN** the response carries an empty diff with source none

### Requirement: Review sheet shows the contract and diff

The task sheet SHALL show the real title once with the id beneath it, a Task contract section listing only recorded fields with acceptance criteria as a read-only checklist (or "No contract recorded"), and the diff with its source. (DW-003, DW-024; MM-14).

#### Scenario: Contract rendered
- **WHEN** a task with an objective and acceptance criteria is opened
- **THEN** the sheet lists the objective and each criterion line, and omits empty fields

## MODIFIED Requirements

### Requirement: Diffs shown in a viewer

Diffs SHALL display in a dedicated viewer that treats file content and patch text as data (no raw HTML interpretation), with changed lines distinguished by text/pattern as well as colour; the viewer SHALL be fed by read-scope `GET /v1/tasks/:id/diff`, returning the checkpoint diff, else the task branch git diff, else an explicit empty diff. (DW-003, DW-024; ADR-019).

#### Scenario: Diff content with markup stays inert
- **WHEN** a diff hunk contains `<script>` or HTML in added lines
- **THEN** the viewer shows the line as escaped text and executes nothing

### Requirement: Task diff route over checkpoint state

The API SHALL expose `GET /v1/tasks/:id/diff` at read scope returning `{taskId, diff, source}`: the latest checkpoint's `state.diff` or `state.patch` string when present, else the task branch git diff, else empty; unknown tasks get a 404 envelope; the route SHALL be read-only. (DW-003, DW-024; ADR-018).

#### Scenario: Recorded diff is returned verbatim
- **WHEN** an admitted read-scope client requests the diff of a task whose latest checkpoint recorded diff text
- **THEN** the response carries that text unchanged with source checkpoint and the task state is untouched

#### Scenario: No recorded diff is an explicit empty state
- **WHEN** neither a checkpoint diff nor a task branch diff exists
- **THEN** the response carries an empty diff string with source none (200), so the UI shows an explicit empty state
