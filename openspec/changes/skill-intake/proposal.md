# Proposal

## Why

DW-012 requires discovered skills to be quarantined, inspected, scanned, pinned and approved before any agent uses them, with uncertain ones flagged to a human. ADR-024 decided the mechanism. This change gives it testable requirements before M3 builds it.

## What Changes

- **skill-intake:**
  - Every new or upgraded skill lands in `<data>/quarantine/<intake-id>/`, outside all agent skill paths. Nothing there is executed, installed or synced.
  - The built-in inspector runs on every OS. It performs Agent Skills validation and builds a file inventory: symlinks, executables, binaries, install scripts, npm lifecycle hooks and size caps. It also detects the licence (unknown means review), surfaces `allowed-tools`, and computes a tree digest.
  - Optional scanners sit behind a `SkillScanner` port, with findings normalised from JSON or SARIF into one table. SkillSpector is the first adapter and runs `--no-llm` inside an L2 sealed sandbox.
  - Risk policy:
    - High findings are blocked, unless the owner overrides per skill and digest with a recorded reason.
    - Medium findings go to human review with the findings shown.
    - Low findings get one-click human approval.
  - Nothing is ever labelled "safe". The UI shows "no findings by <scanners, versions> on <date>".
- **skill-registry:**
  - Approved skills are stored with origin, licence, digest, scanner versions, findings, approver and time.
  - The digest is re-verified before every sync. A mismatch re-quarantines the skill.
  - An upgrade is a new digest and a full re-intake.
  - Activation copies a skill (never symlinks it) into the agent-specific path of a task's checkout, only when the task selects it. Agent paths are marked unverified until tested.
  - Revocation and rollback are supported.

## Capabilities

### New Capabilities

- `skill-intake`: quarantine, inspector, scanners, findings, risk policy, approval decisions.
- `skill-registry`: approved-skill records, pinning and re-verification, upgrade, per-task activation, revocation.

### Modified Capabilities

- (none)

## Shared contracts

Owned here:

- `SkillScanner.scan(path) -> { scanner, version, completed: boolean, findings: [{ id, severity: high|medium|low|info, file?, line?, message }] }`. An incomplete scan never counts as clean.
- `SkillRegistry.activate(taskId, skillIds) -> copied paths`. It refuses any skill whose digest does not match its approval.
- Event kinds `skill.quarantined`, `skill.approved`, `skill.blocked`, `skill.overridden`, `skill.revoked` and `skill.requarantined`, written to the `events` table.

Consumed: `SandboxBackend.run(spec, 'L2')` (change `worker-execution-sandbox`); `redact()`, `log()`, `Config.get()` and `Platform.paths()` (change `config-platform-logging`); `admit()` with the `local` scope required for approval (change `client-api-admission`); task skill selection (capability `task-lifecycle`, task contract).

## Impact

- Future `SkillRegistry` and `SkillScanner` modules. Tables `skills`, `skill_findings` and `skill_approvals` (TECHNICAL-ARCHITECTURE.md §3). Folders `<data>/quarantine/` and `<data>/skills/<name>@<digest>/`. No new dependency; SkillSpector is optional and its install stays parked.
- M0: documentation only.

## Traceability

- PRD: DW-012 (capability library), DW-013 (task-specific context), DW-022 (security gates), DW-023 (privacy).
- ADRs: ADR-024, ADR-022 (L2), ADR-017, ADR-018/027 (approval is local only), SKILLS-AND-SECURITY.md.
- GitHub issue: #5.
- EXECUTION.md scenarios: 6 (skill scanned, pinned, approved or quarantined; unsafe never activated).

## Out of scope

Skill discovery sources and marketplaces (a later change). Choosing which skills a task needs (the architect, through the task contract). The installation of SkillSpector itself (parked item 1).

## Owner approval required

None for this documentation change.

## Acceptance criteria

1. Scenarios for each inspector finding type, an unknown licence, an incomplete scan, and each risk level and its decision path, including the owner override recorded per digest.
2. Digest mismatch before sync re-quarantines; an upgrade triggers a full re-intake.
3. Activation copies only selected, approved, digest-matching skills into one task's checkout; there is no global injection.
4. A remote principal cannot approve or override a skill.
5. `SkillScanner` and `SkillRegistry.activate` appear verbatim in design.md.
6. `openspec validate skill-intake --strict` passes.
