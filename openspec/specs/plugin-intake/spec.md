# plugin-intake Specification

## Purpose
Brings every plugin through the skill-intake path — quarantine, inventory, licence check, tree-digest pin, and approval — so no unexamined plugin is ever started (DW-012; ADR-024; ADR-034).

## Requirements

### Requirement: Plugins enter through the shared intake path

Every new or upgraded plugin SHALL enter through the `skill-intake` path — quarantine, inventory, licence check, and tree-digest pinning — and SHALL NOT be executed or installed during inspection (DW-012; ADR-024; ADR-034).

#### Scenario: New plugin lands in quarantine unexecuted

- **WHEN** a new plugin package is submitted for intake
- **THEN** it lands in quarantine, is inspected without running its code, and is not started or synced anywhere

#### Scenario: Unknown licence goes to human review

- **WHEN** intake cannot determine a plugin's licence
- **THEN** the plugin stays quarantined pending human review, matching the `skill-intake` unknown-licence rule

### Requirement: Approval shows declared capabilities

Approval SHALL present the manifest's declared capabilities — port, read/write paths, network origins, `maxMemoryMb`, and `maxTimeMs`, and on Windows the reduced-isolation label — before the approver confirms (ADR-034; DW-012; DW-022).

#### Scenario: Approver sees capabilities before approving

- **WHEN** a plugin reaches approval review
- **THEN** the approval prompt shows its declared paths, origins, and limits, and nothing is approved before that presentation

### Requirement: Approval is local-scope only

Plugin approval SHALL be admitted only under the `local` scope via `admit()` (capability `client-api`); a remote principal SHALL NOT approve a plugin (ADR-018; DW-022).

#### Scenario: Remote principal cannot approve

- **WHEN** a remote principal attempts to approve a plugin
- **THEN** admission refuses it with no state change and the plugin remains unapproved

#### Scenario: Local principal approves

- **WHEN** a local-scope principal confirms approval for the pinned digest
- **THEN** the approval is recorded against that digest and approver

### Requirement: Tree-digest pinning and re-verification before each start

On approval the plugin's tree digest SHALL be pinned, and before each start the host SHALL recompute it and SHALL NOT start the plugin when it differs from the pinned digest (DW-012; ADR-024; ADR-034).

#### Scenario: Digest mismatch before start re-quarantines

- **WHEN** the recomputed digest differs from the pinned digest, such as after a post-approval edit
- **THEN** the plugin does not start, it returns to quarantine, and the mismatch is reported

#### Scenario: Matching digest starts

- **WHEN** the recomputed digest equals the pinned digest
- **THEN** the pre-start check passes and the plugin may start in state `running`

### Requirement: One port per plugin

A Kind 2 plugin SHALL implement exactly one port, and intake SHALL refuse a manifest whose port is outside the four ports or that claims more than one (ADR-034; DW-005).

#### Scenario: Manifest claiming two ports is refused

- **WHEN** a manifest declares both `SkillScanner` and `KnowledgeIndex` as implemented ports
- **THEN** intake refuses it and it is not approved for either port

### Requirement: No automatic updates; an upgrade is a full re-intake

Plugins SHALL NOT update automatically; an upgrade with a new digest SHALL undergo full re-intake and SHALL NOT inherit the prior digest's approval (DW-012; ADR-024; ADR-034).

#### Scenario: Upgrade triggers re-intake

- **WHEN** an upgraded plugin arrives whose tree digest differs from the approved digest
- **THEN** it re-enters quarantine for inventory, licence check, and fresh approval, and the old approval does not approve it

### Requirement: Revocation stops a plugin

The system SHALL allow a `local`-scope principal to revoke an approved plugin, after which it is never started again (DW-022; ADR-024).

#### Scenario: Revoked plugin cannot start

- **WHEN** a plugin in state `approved` is revoked
- **THEN** its state becomes `revoked`, recorded with the revoker, and a later start attempt is refused

### Requirement: Empty plugin list is stated
When `devweft plugin list` returns no plugins, the human output SHALL print `(no plugins)` and exit `0`; `--json` output SHALL be unchanged (no line). (DW-012; ADR-020)

#### Scenario: Empty plugin list prints a marker
- **WHEN** a user runs `devweft plugin list` and the controller holds no plugins
- **THEN** stdout carries `(no plugins)` and the exit code is `0`
