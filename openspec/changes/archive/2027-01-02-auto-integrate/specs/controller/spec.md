# Spec Delta

## ADDED Requirements

### Requirement: Auto-integrate is a per-project setting, off by default
The controller SHALL keep one auto-integrate setting per registered project in the store, off unless a person turns it on. Configuration files, `approvalMode` and repository contents SHALL NOT turn it on. Removing a project SHALL remove its setting. (DW-014, DW-010; ADR-017, ADR-028, ADR-031)

#### Scenario: Default is off
- **WHEN** a project is registered without the setting, or existed before this change
- **THEN** auto-integrate is off for that project

#### Scenario: Setting survives restart and stays in its project
- **WHEN** auto-integrate is turned on for project A and the controller restarts
- **THEN** it is on for A and off for project B

#### Scenario: Global approval mode has no effect
- **WHEN** `approvalMode` is `auto` and a project's auto-integrate setting was never turned on
- **THEN** a passed review in that project leaves the task `reviewed`

#### Scenario: Re-registered project starts off
- **WHEN** a project with auto-integrate on is removed and the same id is registered again without the setting
- **THEN** auto-integrate is off

### Requirement: Turning auto-integrate on needs a local person or a passkey
The controller SHALL let a local human principal, or a remote principal with `operate` scope and a fresh passkey confirmation, turn auto-integrate on. Either principal SHALL be able to turn it off without a passkey. Each change SHALL be recorded as an `auto-integrate-changed` event naming the actor and the new value. (DW-014, DW-022; ADR-028, ADR-046)

#### Scenario: Local change is audited
- **WHEN** a local human turns auto-integrate on
- **THEN** the setting is on and one `auto-integrate-changed` event names that actor and `enabled: true`

#### Scenario: Remote session with a passkey
- **WHEN** a remote principal with `operate` scope and a fresh passkey confirmation turns auto-integrate on
- **THEN** the setting is on and the event names that principal

#### Scenario: Remote session without a passkey
- **WHEN** a remote principal with `operate` scope asks to turn auto-integrate on without a fresh confirmation
- **THEN** the request is refused with 403 `reconfirm-required` and the setting is unchanged

#### Scenario: Remote session can turn it off
- **WHEN** a remote principal with `operate` scope turns auto-integrate off without a passkey
- **THEN** the setting is off and the change is recorded

#### Scenario: Read-only principal
- **WHEN** a principal with only `read` scope asks to change the setting
- **THEN** the request is refused with 403 and the setting is unchanged

### Requirement: A passed review integrates once when auto-integrate is on
When auto-integrate is on and an explicit pass verdict is recorded through the review command without `skipAutoIntegrate`, the controller SHALL make one attempt, before answering, to integrate that task into `ai/integration` with the same rules as manual integration. It SHALL NOT write the target branch, approve a merge or push. (DW-009, DW-014; ADR-022, ADR-028)

#### Scenario: Clean integration after a pass
- **WHEN** auto-integrate is on and a person passes a task whose branch merges cleanly
- **THEN** the task is `integrated`, `ai/integration` contains its commit and the target branch is unchanged

#### Scenario: Setting off keeps manual integration
- **WHEN** auto-integrate is off and a person passes a task
- **THEN** the task is `reviewed` and `ai/integration` is unchanged

#### Scenario: Fail or refused pass
- **WHEN** auto-integrate is on and the verdict is fail, or the pass is refused for an empty diff or a vacant leadership
- **THEN** no integration is attempted

#### Scenario: Verdict missing from the request
- **WHEN** auto-integrate is on and a review command arrives without an explicit `pass` verdict
- **THEN** no integration is attempted

#### Scenario: Turning it on is not retroactive
- **WHEN** a task is already `reviewed` and auto-integrate is then turned on
- **THEN** the task stays `reviewed` until a person integrates it

#### Scenario: Turning it off applies to the next pass
- **WHEN** auto-integrate is turned off and a person then passes a task
- **THEN** the task is `reviewed` and earlier integrations stay in place

#### Scenario: No integration path available
- **WHEN** the controller has no integration path wired and a person passes a task with auto-integrate on
- **THEN** the task stays `reviewed`

### Requirement: A failed automatic integration keeps the review pass
When an automatic integration attempt conflicts or is refused, the controller SHALL keep the recorded pass, leave the task `reviewed`, record the same refusal as manual integration, and make no further automatic attempt for that pass. (DW-010, DW-014; ADR-028)

#### Scenario: Conflict
- **WHEN** the automatic attempt conflicts with `ai/integration`
- **THEN** the task is `reviewed`, `ai/integration` is unchanged, and Redo on latest and Reject are available

#### Scenario: Integration unavailable
- **WHEN** `ai/integration` is checked out in a worktree during the automatic attempt
- **THEN** the task is `reviewed` and the refusal says to switch that worktree to another branch

#### Scenario: No retry later
- **WHEN** an automatic attempt was refused and later scheduler ticks run or the controller restarts
- **THEN** no further automatic attempt is made and manual integration is still accepted

### Requirement: Automatic integration is marked in the audit trail
An automatic integration SHALL use the actor `auto-integrate` and SHALL add `trigger: auto` and the reviewer of the triggering pass to the `integration-recorded` event. Manual integration events SHALL keep their current form. (DW-022, DW-024; ADR-017)

#### Scenario: Automatic event
- **WHEN** a task is integrated automatically
- **THEN** its `integration-recorded` event has actor `auto-integrate`, `trigger: auto`, the reviewer and the merge commit SHA

#### Scenario: Manual event
- **WHEN** a person integrates a task manually
- **THEN** the event carries that person's actor and no `trigger: auto`
