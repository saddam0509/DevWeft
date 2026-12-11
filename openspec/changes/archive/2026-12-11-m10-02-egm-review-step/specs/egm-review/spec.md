# egm-review Specification

## Purpose
Run a fresh-context Elephant-Goldfish Model review of a task's plan/specification in the reviewer role before work starts, attach the findings as task evidence, and hold the task for human acknowledgement when blockers are found (ADR-042; DW-005, DW-011).

## ADDED Requirements

### Requirement: EGM review runs headless in a fresh folder through the sandbox
A review run SHALL assemble a fresh review folder under the data root — `plan.md` built from the task objective plus copies of the change's `proposal.md`/`design.md`/`tasks.md` when a checkout or repository provides them — `git init` it, and run the proven argv through the sandbox backend at the configured level (review folder writable, pinned EGM clone read-only, 30-minute timeout) (ADR-042; DW-005, DW-022).

#### Scenario: Manual review runs the proven argv and collects reports
- **WHEN** a human triggers a review for a task whose reviewer agent is Claude Code
- **THEN** the run executes exactly the proven argv in the fresh folder, and the stage reports plus the JSON result are recorded as task evidence

#### Scenario: Timeout stops the tree and collects what exists
- **WHEN** the review exceeds 30 minutes
- **THEN** the process tree is stopped, whatever report files exist are collected, and the outcome names the timeout instead of inventing a verdict

#### Scenario: Non-Claude reviewer is unavailable, never substituted
- **WHEN** the reviewer role resolves to any agent other than Claude Code, or to no candidate
- **THEN** the run returns `unavailable` with a plain-language reason and no other agent or paid model is invoked

### Requirement: Consolidated report counts are parsed tolerantly
The review SHALL parse blocker, major and nit counts from `consolidated_review_report.md` (section entries `A<n>.`/`B<n>.`/`C<n>.` cross-checked with the verdict sentence); any count that cannot be read SHALL be `null` (unknown), never guessed, and parsing never throws (ADR-042; DW-023).

#### Scenario: Real proof report counts
- **WHEN** the consolidated report is the recorded proof report (3 blockers, B1–B10 majors, C1–C11 nits)
- **THEN** the counts are blockers 3, majors 10, nits 11

#### Scenario: Unreadable report yields nulls
- **WHEN** the consolidated report is missing or its sections cannot be read
- **THEN** every unreadable count is `null` and the run outcome reports the missing report instead of a clean verdict

### Requirement: Review triggering is human-gated or role-configured, blockers hold for acknowledgement
A review SHALL start only from the human-gated `egm-review` task command (local scope, human principal) or automatically when the reviewer role rule `egmReview` is `before-start` and the task becomes startable; when a finished review reports blockers > 0 the task SHALL wait in `blocked` until a human resumes it, which is the acknowledgement (ADR-042, ADR-041 decision 6, ADR-014; DW-011, DW-022).

#### Scenario: Non-human principal cannot start a review
- **WHEN** a remote principal or one without `local` scope posts the `egm-review` command
- **THEN** the request is refused before any folder is prepared or process started

#### Scenario: Default off never auto-starts
- **WHEN** the reviewer rule is `off` (the default) and a task becomes startable
- **THEN** no review starts and no review event is emitted

#### Scenario: Blockers hold the task until resume
- **WHEN** a before-start review finishes with blockers > 0 for a still-startable task
- **THEN** the task moves to `blocked` with the counts in the `egm-review-finished` payload, and a human `resume` returns it to `ready`

### Requirement: Review lifecycle is visible through events and status surfaces
Every review SHALL append `egm-review-started` and `egm-review-finished` events (outcome, counts, report paths); the latest finished review SHALL appear in `devweft status` and in task detail, and no surface invents a count the report did not yield (ADR-042; DW-006, DW-023).

#### Scenario: Finished review is visible on status and task detail
- **WHEN** a review finishes and the user runs `devweft status` or `devweft task status <id>`
- **THEN** the latest outcome and its counts (or `unknown` for null) are shown, sourced from the event stream

#### Scenario: Unavailable review still records its reason
- **WHEN** a review returns `unavailable`
- **THEN** the finished event carries the reason and status shows the outcome without counts
