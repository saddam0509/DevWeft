## ADDED Requirements

### Requirement: Merged-but-skipped tasks are reported honestly
When `POST /v1/projects/:id/merge-integration` has merged `ai/integration` into the target branch, a task that cannot advance to `approved-merge` (for example because its linked change is archived) SHALL NOT fail the request or hide the completed merge. The response SHALL keep `approved` and add `skipped` with the task id and reason, other tasks SHALL still be approved, and the merge step SHALL name the skipped task as a note rather than an error. (ADR-028; DW-003, DW-022)

#### Scenario: Merged task whose linked change is archived is reported as skipped
- **WHEN** main is merged with ai/integration and an integrated task's linked change is archived
- **THEN** the request returns 200 with the merge result, the task is listed in `skipped` with its reason, other integrated tasks are still approved, and the page names the skipped task with a note rather than an error
