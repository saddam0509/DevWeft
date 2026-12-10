# skill-registry Specification

## Purpose
Records approved skills with origin, licence, digest, scanner versions, findings, approver, and time, and controls pinning re-verification, upgrades, per-task activation, revocation, and rollback.

## Requirements

### Requirement: Approved-skill record

The system SHALL store each approved skill with origin, licence, digest, scanner names and versions, findings, approver, and approval time, in tables `skills`, `skill_findings`, and `skill_approvals`. (DW-012; ADR-024; ADR-017)

#### Scenario: Approved skill is recorded

- **WHEN** a skill is approved and registered
- **THEN** its `skills` row carries origin, licence, digest, and status, and its `skill_approvals` row carries approver and time

#### Scenario: Findings remain attached to the record

- **WHEN** a registered skill is viewed after approval
- **THEN** its recorded findings and scanner versions are still retrievable from `skill_findings`

### Requirement: Pinned storage path

An approved skill SHALL be stored once under `<data>/skills/<name>@<digest>/` and keyed by its digest. (DW-012; ADR-024; ADR-017)

#### Scenario: Wrong digest is not stored as approved

- **WHEN** a skill copy's digest differs from the approved digest
- **THEN** it is not written to `<data>/skills/<name>@<approved-digest>/` as if approved, and re-quarantine applies instead

### Requirement: Re-verification before every sync

Before every sync the system SHALL recompute the tree digest and SHALL refuse to sync when it differs from the approved digest. (DW-012; DW-022; ADR-024)

#### Scenario: Matching digest syncs

- **WHEN** pre-sync re-verification recomputes a digest equal to the approved digest
- **THEN** the sync proceeds for that skill

#### Scenario: Mismatch re-quarantines

- **WHEN** pre-sync re-verification recomputes a digest different from the approved digest, such as after a post-approval edit
- **THEN** the skill is moved back to quarantine, an events row with kind `skill.requarantined` is written, and no sync of that copy occurs

#### Scenario: Missing approved copy

- **WHEN** pre-sync re-verification cannot read the approved copy
- **THEN** the sync for that skill is refused and the skill is flagged for re-intake, not synced from another source

### Requirement: Upgrade is a full re-intake

An upgrade SHALL be treated as a new digest requiring full re-intake: quarantine, inspection, scanning, and approval, with no approval carried over from the old digest. (DW-012; ADR-024)

#### Scenario: Upgrade re-enters quarantine

- **WHEN** an upgraded skill arrives whose digest differs from the registered digest
- **THEN** it lands in `<data>/quarantine/<intake-id>/` and a `skill.quarantined` event is written

#### Scenario: Old approval does not approve the upgrade

- **WHEN** an upgrade with a new digest has completed fresh inspection but has no approval for that digest
- **THEN** it is not registered under its new digest and the previous digest's approval does not apply to it

### Requirement: Registry promotes only after approval

The system SHALL promote a skill to `<data>/skills/<name>@<digest>/` only after a recorded approval for that digest, or an owner override for that digest. (DW-012; ADR-024)

#### Scenario: Unapproved skill is not promoted

- **WHEN** a quarantined skill has no approval or override for its digest
- **THEN** no `<data>/skills/<name>@<digest>/` copy is created for it

#### Scenario: Approved skill is promoted

- **WHEN** a skill has a recorded approval for its digest
- **THEN** exactly one copy exists at `<data>/skills/<name>@<digest>/` and its digest re-verifies before sync

### Requirement: Per-task activation copies selected skills only

Activation SHALL copy, never symlink, only the skills selected in a task's contract into that task's checkout at the agent-specific path, and SHALL NOT inject skills globally. (DW-012; DW-013; ADR-024)

#### Scenario: Selected approved skills are copied

- **WHEN** a task selects skills S1 and S2, both approved with matching digests, and activation runs for that task
- **THEN** copies of S1 and S2 exist in that task's checkout at the agent-specific path, as regular files, and in no other task's checkout

#### Scenario: Unselected approved skill is not copied

- **WHEN** a task selects only S1 and an approved S2 exists in the registry
- **THEN** activation writes S1 into the checkout and does not write S2

#### Scenario: No global injection

- **WHEN** activation runs for any task
- **THEN** no skill is written to a global or home agent skill path outside task checkouts

#### Scenario: Symlink is never used for activation

- **WHEN** activation copies a selected skill into a task checkout
- **THEN** the checkout entries are regular files and directories, and none is a symlink to the pinned store copy

### Requirement: Activation refuses unapproved or mismatched skills

`SkillRegistry.activate(taskId, skillIds)` SHALL refuse any requested skill that is not approved, is revoked, or whose digest does not match its approval. (DW-012; DW-022; ADR-024)

#### Scenario: Unapproved skill is refused

- **WHEN** a task selects a skill with no approval for its digest
- **THEN** activation refuses that skill, writes no copy of it, and the refusing reason is recorded

#### Scenario: Digest mismatch is refused

- **WHEN** activate is called for a skill whose current digest differs from its approved digest
- **THEN** activation refuses it and the skill is routed to re-quarantine instead of being copied

#### Scenario: Blocked skill is refused

- **WHEN** a task selects a high-risk skill with no owner override for its digest
- **THEN** activation refuses it and writes no copy into the checkout

#### Scenario: One bad skill does not copy the others silently

- **WHEN** a task selects one valid and one refused skill
- **THEN** the refused skill is not copied and the result reports the refusal explicitly rather than succeeding silently

### Requirement: Revocation

Revocation SHALL mark a skill revoked, record an events row with kind `skill.revoked`, and prevent all further activation of that skill and digest. (DW-012; DW-022; ADR-024)

#### Scenario: Revoked skill cannot be activated

- **WHEN** a skill has been revoked and a task selects it for activation
- **THEN** activation refuses it and writes no copy into any checkout

#### Scenario: Revocation is recorded

- **WHEN** a skill is revoked
- **THEN** an events row with kind `skill.revoked` records the skill, digest, time, and actor

### Requirement: Rollback to previous digest

Rollback SHALL restore the previous approved digest as the active pinned version for a skill, subject to re-verification before sync. (DW-012; ADR-024)

#### Scenario: Rollback restores the prior digest

- **WHEN** a skill has approved digests D1 then D2 and rollback to D1 is requested
- **THEN** the active pinned digest becomes D1, digest D1 is re-verified before sync, and D2 is no longer the active version

#### Scenario: Rollback to an unapproved digest is refused

- **WHEN** rollback targets a digest with no recorded approval or override
- **THEN** the rollback is refused and the active pinned digest is unchanged

### Requirement: Agent paths unverified until tested

Agent-specific skill paths SHALL come from runner adapters and SHALL be marked unverified until tested per platform. (DW-012; DW-013; ADR-024)

#### Scenario: Unverified path is labelled

- **WHEN** an agent path has not yet been tested on the current platform
- **THEN** that path is presented as unverified, and activation into it is not claimed as verified

#### Scenario: Tested path is labelled verified

- **WHEN** an agent path has passed its platform test
- **THEN** that path may be presented as verified for that agent and platform

### Requirement: Local-only registry writes

Approvals, overrides, revocations, and rollback SHALL require the `local` scope through `admit()`; a remote principal SHALL NOT perform them. (DW-022; DW-023; ADR-024)

#### Scenario: Remote principal cannot revoke

- **WHEN** a remotely paired principal submits a revocation
- **THEN** the request is refused and the skill status is unchanged

#### Scenario: Remote principal cannot roll back

- **WHEN** a remotely paired principal submits a rollback
- **THEN** the request is refused and the active pinned digest is unchanged

#### Scenario: Local owner revocation is admitted

- **WHEN** the local owner revokes a skill through the local scope
- **THEN** the revocation is recorded and later activation of that digest is refused

### Requirement: Dispatch activates selected skills or refuses the attempt
Before a worker starts, the controller SHALL activate each skill selected in the task through the registry into the task checkout. If any selected skill is unapproved, revoked, missing or fails re-verification, the controller SHALL refuse the attempt, record the reasons, and not start the worker. (DW-012; DW-022; ADR-024)

#### Scenario: Approved skills are present when the worker starts
- **WHEN** a task selects an approved, verified skill and is dispatched
- **THEN** the skill is copied into the checkout's agent skill path before the worker starts

#### Scenario: Unapproved selected skill blocks launch
- **WHEN** a task selects a skill that is not approved or was revoked
- **THEN** the attempt is refused with the skill name and reason recorded, and no worker process starts

#### Scenario: Task with no selected skills is unaffected
- **WHEN** a task selects no skills
- **THEN** dispatch proceeds as before and no skill is activated
