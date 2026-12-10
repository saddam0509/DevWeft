# skill-intake Specification

## Purpose
Quarantines newly discovered or upgraded skills outside every agent skill path, inspects them without executing their code, runs optional scanners behind a port, and applies the risk policy that blocks, reviews, or approves them before registration.

## Requirements

### Requirement: Quarantine landing

The system SHALL place every new or upgraded skill in `<data>/quarantine/<intake-id>/`, outside all agent skill paths, and SHALL NOT execute, install, or synchronise anything from quarantine. (DW-012; ADR-024)

#### Scenario: New skill lands in quarantine

- **WHEN** a new skill is received for intake
- **THEN** it exists only under `<data>/quarantine/<intake-id>/`, an events row with kind `skill.quarantined` is written, and no copy exists in any agent skill path

#### Scenario: Quarantined skill is not synchronised

- **WHEN** a quarantined skill has not been approved
- **THEN** no copy of it is written to `<data>/skills/` or to any task checkout

### Requirement: Inspection never executes skill code

The built-in inspector SHALL examine quarantined skill files without executing any skill code, install script, or lifecycle hook. (DW-012; DW-022; ADR-024)

#### Scenario: Lifecycle hook is not run during inspection

- **WHEN** inspection runs on a skill whose `package.json` has a `postinstall` script that would create a marker file
- **THEN** the marker file is not created after inspection completes

#### Scenario: Install script is not run during inspection

- **WHEN** inspection runs on a skill containing `setup.py`, `install.sh`, or `install.ps1`
- **THEN** a high install-script finding is recorded for that file and the script is not executed

### Requirement: Agent Skills validation

The built-in inspector SHALL validate `SKILL.md` against the Agent Skills rules: manifest present, name 1-64 chars of lowercase alphanumerics and single hyphens matching the parent folder, description 1-1024 chars. (DW-012; ADR-024)

#### Scenario: Missing SKILL.md is high

- **WHEN** a skill folder has no `SKILL.md`
- **THEN** a high `no-skill-manifest` finding is recorded and the skill risk is high

#### Scenario: Name not matching parent folder is high

- **WHEN** the `SKILL.md` name differs from its parent folder name
- **THEN** a high `invalid-name` finding is recorded and the skill risk is high

#### Scenario: Invalid name format is high

- **WHEN** the `SKILL.md` name is 65 chars, or contains uppercase, underscores, or a double hyphen
- **THEN** a high `invalid-name` finding is recorded and the skill risk is high

#### Scenario: Missing description is high

- **WHEN** `SKILL.md` frontmatter has no `description`
- **THEN** a high `invalid-description` finding is recorded and the skill risk is high

#### Scenario: Oversize description is high

- **WHEN** the `SKILL.md` description exceeds 1024 chars
- **THEN** a high `invalid-description` finding is recorded and the skill risk is high

### Requirement: High-severity file inventory findings

The inspector SHALL report as high: a symlink escaping the skill folder, a binary file, an install script, an npm lifecycle hook, an unparsable `package.json`, and any file or total size over the size caps. (DW-012; ADR-024)

#### Scenario: Symlink escaping the skill folder is high

- **WHEN** a skill contains a symlink whose resolved target is outside the skill folder, such as `/etc/passwd`
- **THEN** a high `symlink-escape` finding is recorded for that path and the skill risk is high

#### Scenario: Binary file is high

- **WHEN** a skill file contains a NUL byte in its first 8192 bytes, such as an ELF binary
- **THEN** a high `binary` finding is recorded for that file and the skill risk is high

#### Scenario: Install script file is high

- **WHEN** a skill contains a file named `setup.py`, `install.sh`, or `install.ps1`
- **THEN** a high `install-script` finding is recorded for that file and the skill risk is high

#### Scenario: npm lifecycle hook is high

- **WHEN** a skill `package.json` defines any of `preinstall`, `install`, `postinstall`, or `prepare` scripts
- **THEN** a high lifecycle finding naming that hook is recorded and the skill risk is high

#### Scenario: Unparsable package.json is high

- **WHEN** a skill `package.json` cannot be parsed as JSON
- **THEN** a high `unparsable-package-json` finding is recorded and the skill risk is high

#### Scenario: Oversize single file is high

- **WHEN** any single skill file exceeds the single-file size cap
- **THEN** a high `oversize-file` finding is recorded for that file and the skill risk is high

#### Scenario: Oversize total is high

- **WHEN** the combined size of all skill files exceeds the total size cap
- **THEN** a high `oversize-total` finding is recorded and the skill risk is high

### Requirement: Medium-severity inventory findings and allowed-tools

The inspector SHALL report as medium: executable files, symlinks whose target stays inside the skill folder, and any `allowed-tools` declaration, showing the declared tools. (DW-012; ADR-024)

#### Scenario: Executable script is medium

- **WHEN** a skill file has its executable bit set, such as a `chmod 755` shell script
- **THEN** a medium `executable` finding is recorded for that file and, with no high finding, the skill risk is medium

#### Scenario: Internal symlink is medium

- **WHEN** a skill symlink resolves to a target inside the same skill folder
- **THEN** a medium `symlink` finding is recorded for that path and the finding is not high

#### Scenario: allowed-tools is surfaced as medium

- **WHEN** `SKILL.md` frontmatter declares `allowed-tools`, such as `Bash(git:*)`
- **THEN** a medium `pre-approved-tools` finding records the declared value and the skill risk is at least medium

#### Scenario: No allowed-tools declaration

- **WHEN** `SKILL.md` frontmatter has no `allowed-tools` key
- **THEN** no `pre-approved-tools` finding is recorded for that skill

### Requirement: Licence detection and unknown licence

The inspector SHALL detect the skill licence and SHALL flag an unknown licence for human review; an unknown licence SHALL NOT be treated as known or approved. (DW-012; ADR-024)

#### Scenario: Unknown licence goes to human review

- **WHEN** no licence is detected for a skill
- **THEN** the licence is recorded as unknown, the skill is flagged for human review, and one-click approval is not offered for it

#### Scenario: Known licence is recorded

- **WHEN** a licence such as MIT is detected from the skill files
- **THEN** that licence identifier is stored on the skill record for registration

### Requirement: Tree digest

The inspector SHALL compute a tree digest over sorted relative paths, entry types, the executable bit, per-file SHA-256 content hashes, and symlink targets, without following symlinks. (DW-012; ADR-024)

#### Scenario: Digest is stable across copies

- **WHEN** the same skill tree is copied to a second folder and digested again
- **THEN** both digests are identical

#### Scenario: Content edit changes digest

- **WHEN** one byte is appended to a file inside an inspected skill
- **THEN** the recomputed digest differs from the digest recorded at inspection

#### Scenario: Executable-bit change changes digest

- **WHEN** a file inside an inspected skill gains its executable bit
- **THEN** the recomputed digest differs from the digest recorded at inspection

#### Scenario: Added file changes digest

- **WHEN** a new empty file is added inside an inspected skill
- **THEN** the recomputed digest differs from the digest recorded at inspection

#### Scenario: Symlink retarget changes digest

- **WHEN** an internal symlink is retargeted from one in-folder file to another
- **THEN** the recomputed digest differs from the digest recorded at inspection

### Requirement: External scanners behind the port

All findings SHALL be stored in the single `skill_findings` table; external scanner JSON or SARIF output SHALL be normalised into the same row shape with scanner name, version, severity, file, line, and message. (DW-012; ADR-024; ADR-017)

#### Scenario: JSON scanner output is normalised

- **WHEN** a scanner returns JSON findings for a quarantined skill
- **THEN** each finding becomes a `skill_findings` row carrying that scanner name and version

#### Scenario: SARIF scanner output is normalised

- **WHEN** a scanner returns SARIF findings for a quarantined skill
- **THEN** each SARIF result becomes a `skill_findings` row in the same shape as JSON-derived rows

#### Scenario: No external scanner installed

- **WHEN** no optional external scanner is installed
- **THEN** intake still completes using the built-in inspector findings alone

### Requirement: Incomplete scan is never clean

A scan whose completed flag is false, or that crashes, times out, or is cut short, SHALL be recorded incomplete and SHALL NOT count as clean or as no findings. (DW-012; DW-022; ADR-024)

#### Scenario: Scanner reports incomplete

- **WHEN** a scanner returns `completed: false` for a skill
- **THEN** the scan is recorded incomplete, the skill stays quarantined pending re-scan or review, and no no-findings label is shown for it

#### Scenario: Scanner crashes before output

- **WHEN** a scanner process exits without producing findings output
- **THEN** the scan is recorded incomplete and the skill is not treated as clean

#### Scenario: Completed scan with zero findings

- **WHEN** a scanner returns `completed: true` with an empty findings list
- **THEN** that scan is recorded complete with zero findings for that scanner and version

### Requirement: Sealed scanner execution

The SkillSpector adapter SHALL run `scan --no-llm --format json --fail-on-incomplete` inside the L2 sealed sandbox via `SandboxBackend.run(spec, 'L2')`, with no network and no LLM stage. (DW-012; DW-023; ADR-024; ADR-022)

#### Scenario: Scanner runs sealed with no network

- **WHEN** the SkillSpector adapter scans a quarantined skill
- **THEN** the process runs inside L2 with network disabled and no provider credentials in its environment, so any live vulnerability lookup uses its offline list

#### Scenario: Scanner network attempt is refused

- **WHEN** a sealed scanner run attempts an outbound network connection
- **THEN** the connection is refused and the scan either completes on its offline list or is recorded incomplete, never clean by default

#### Scenario: No model call during sealed scan

- **WHEN** the SkillSpector adapter scans a skill
- **THEN** no model call is made, because the adapter runs with `--no-llm`

### Requirement: Risk classification

The intake risk SHALL be high when any high finding exists, otherwise medium when any medium finding exists, otherwise low. (DW-022; ADR-024)

#### Scenario: High finding dominates

- **WHEN** a skill has both a high finding and a medium finding
- **THEN** its risk is high

#### Scenario: Medium only

- **WHEN** a skill has medium findings and no high findings
- **THEN** its risk is medium

#### Scenario: No findings is low

- **WHEN** a skill has no inspector or scanner findings and its scan completed
- **THEN** its risk is low

### Requirement: High blocked; owner override per digest

A high-risk skill SHALL be blocked until the owner overrides that exact skill and digest with a recorded reason; an override SHALL apply to that digest only. (DW-012; DW-022; ADR-024)

#### Scenario: High without override is blocked

- **WHEN** a skill's risk is high and no owner override exists for its digest
- **THEN** its status is blocked, an events row with kind `skill.blocked` is written, and it cannot be registered or activated

#### Scenario: Owner override unblocks one digest

- **WHEN** the owner overrides a high skill for digest D with a non-empty recorded reason
- **THEN** an events row with kind `skill.overridden` and an approval row for that skill and digest are written, and digest D may proceed to registration

#### Scenario: Override without a reason is refused

- **WHEN** an override is submitted with an empty reason
- **THEN** the override is refused and the skill remains blocked

#### Scenario: Override does not carry to a new digest

- **WHEN** a skill is overridden at digest D and a changed copy arrives with digest D2 that is still high
- **THEN** digest D2 remains blocked until it is itself overridden or cleared

### Requirement: Medium human review

A medium-risk skill SHALL go to human review with its findings shown, and SHALL become registrable only after a local human approval recorded against its digest. (DW-012; ADR-024)

#### Scenario: Medium awaits review with findings shown

- **WHEN** a skill's risk is medium
- **THEN** it is queued for human review listing its findings, and it is not auto-approved

#### Scenario: Human rejects a medium skill

- **WHEN** a human declines a medium skill at review
- **THEN** no approval row is created for its digest and the skill remains unapproved in quarantine

#### Scenario: Human approves a medium skill

- **WHEN** a local human approves a medium skill at review
- **THEN** an approval row for its digest and an events row with kind `skill.approved` are written

### Requirement: Low one-click approval

A low-risk skill with a known licence and a completed scan SHALL be approvable by one local click, recording approver, digest, and time. (DW-012; ADR-024)

#### Scenario: Low skill approved in one click

- **WHEN** a local human clicks approve on a low-risk skill with a known licence and completed scans
- **THEN** an approval row recording approver, digest, and time is written and the skill may be registered

#### Scenario: Low skill with unknown licence is not one-click approved

- **WHEN** a low-risk skill's licence is unknown
- **THEN** the one-click path does not approve it and it follows the human-review path instead

#### Scenario: Low skill with incomplete scan is not approved as clean

- **WHEN** a skill has no findings but a required scan is incomplete
- **THEN** it is not approved on the low path until the scan completes or a human decides with the incomplete state shown

### Requirement: Local-only approval and override

Approvals and owner overrides SHALL require the `local` scope through `admit()`; a remote principal, agent, or architect SHALL NOT approve or override a skill. (DW-022; DW-023; ADR-024)

#### Scenario: Remote principal cannot approve

- **WHEN** a remotely paired principal submits a skill approval
- **THEN** the request is refused, no approval row is created, and the skill status is unchanged

#### Scenario: Remote principal cannot override

- **WHEN** a remotely paired principal submits an owner override for a blocked skill
- **THEN** the request is refused, no override row is created, and the skill remains blocked

#### Scenario: Agent or architect cannot approve

- **WHEN** an agent or the architect submits a skill approval or override
- **THEN** the request is refused and the skill status is unchanged

#### Scenario: Local owner approval is admitted

- **WHEN** the local owner approves a skill through the local scope
- **THEN** the approval is admitted and recorded with approver and time

### Requirement: Never labelled safe

Results SHALL be labelled "no findings by <scanners, versions> on <date>" and SHALL NOT label any skill "safe". (DW-012; DW-022; ADR-024)

#### Scenario: Clean result wording

- **WHEN** all completed scans for a skill returned zero findings
- **THEN** the displayed verdict is "no findings by <scanners, versions> on <date>" for those scanners and that date

#### Scenario: Incomplete scan is not shown as no findings

- **WHEN** a skill's scan is incomplete
- **THEN** the no-findings label is not shown for that scanner

#### Scenario: The word safe is not used as a verdict

- **WHEN** a skill has zero findings from every completed scan
- **THEN** its displayed verdict does not claim the skill is "safe"

### Requirement: Owner adds a skill through the controller
A local human SHALL add a skill from a local folder through the controller: it lands in quarantine, is inspected, runs the configured scanners (built-in only by default) and receives a risk decision, returning the intake id and verdict. Agent and remote principals SHALL be refused with nothing landed. (DW-012; ADR-024; ADR-017)

#### Scenario: Owner adds a local skill folder
- **WHEN** the local owner runs the add command with a skill folder
- **THEN** the skill is quarantined and inspected, and the intake id, risk and verdict label are returned without activating it

#### Scenario: Non-human principal cannot add a skill
- **WHEN** an agent or remote principal requests a skill add
- **THEN** the request is refused and no intake is created

### Requirement: Empty skill list is stated
When `devweft skill list` returns no skills, the human output SHALL print `(no skills)` and exit `0`; `--json` output SHALL be unchanged (no line). (DW-012; ADR-020)

#### Scenario: Empty skill list prints a marker
- **WHEN** a user runs `devweft skill list` and the controller holds no skills
- **THEN** stdout carries `(no skills)` and the exit code is `0`
