# configuration Specification

## Purpose
Settings files, schema validation, precedence with the tighten-only rule for project files, and the `devweft config` commands that edit them.

## Requirements

### Requirement: Config files and locations
The system SHALL store user settings in `<config>/config.json` and optional project settings in `.devweft/config.json` at the repository root; both files SHALL declare `"$schema"`. (ADR-031; PRD DW-022)

#### Scenario: User file loads as the user layer
- **WHEN** a valid user file exists at the resolved `<config>/config.json`
- **THEN** `Config.explain` reports source `user` for each key that file sets

#### Scenario: Absent project file is not an error
- **WHEN** `.devweft/config.json` does not exist in the repository
- **THEN** effective settings resolve from defaults and the user file, with no error reported

#### Scenario: Project file loads as the project layer
- **WHEN** a valid `.devweft/config.json` exists at the repository root
- **THEN** `Config.explain` reports source `project` for keys it sets that are not ignored widening

### Requirement: Schema validation reports file and key path
Both config files SHALL validate against the JSON Schema published with DevWeft; unknown keys, invalid values and a missing `"$schema"` SHALL be errors naming the file and key path, never silently ignored. (ADR-031; PRD DW-022)

#### Scenario: Unknown key in user file is an error
- **WHEN** the user file contains a key not in the published schema
- **THEN** validation fails with an error naming `<config>/config.json` and that key path, and the value is not effective

#### Scenario: Invalid value in project file is an error
- **WHEN** the project file sets a budget key to a negative number
- **THEN** validation fails naming `.devweft/config.json` and the budget key path, and the invalid value is not effective

#### Scenario: Missing schema declaration is an error
- **WHEN** a config file has no `"$schema"` declaration
- **THEN** validation fails with an error naming that file

#### Scenario: Valid files pass validation
- **WHEN** both files validate against the published schema
- **THEN** no validation error is reported and their values are effective per precedence

### Requirement: Schema rejects secrets, remote-access and runtime state
The published schema SHALL reject secret, token, remote-access, pairing and runtime-state keys in every config file; runtime state SHALL stay in the store. (ADR-031; ADR-027; PRD DW-023)

#### Scenario: Secret key is rejected
- **WHEN** the user file contains a token or password key
- **THEN** schema validation rejects it naming the file and key path, and the secret value never becomes an effective setting

#### Scenario: Remote-access setting is rejected
- **WHEN** the project file contains a remote-access or pairing setting
- **THEN** schema validation rejects it naming `.devweft/config.json` and the key path

#### Scenario: Runtime-state key is rejected
- **WHEN** a config file contains a task-status or lease key
- **THEN** schema validation rejects it naming the file and key path

### Requirement: Precedence and one-invocation flags
Effective settings SHALL resolve as built-in defaults < user file < project file < command-line flags, where flags apply to one invocation only. (ADR-031; PRD DW-022)

#### Scenario: Built-in default applies when no file sets a key
- **WHEN** no user or project file sets the key
- **THEN** `Config.get` returns the built-in default and `Config.explain` reports source `default`

#### Scenario: User file overrides the default
- **WHEN** the user file sets a key and the project file does not
- **THEN** the effective value is the user value and `Config.explain` reports source `user`

#### Scenario: Project file overrides the user file
- **WHEN** the project file sets a non-trust key such as a test command that the user file also sets
- **THEN** the effective value is the project value and `Config.explain` reports source `project`

#### Scenario: Flag applies to one invocation only
- **WHEN** an invocation passes a flag for a key
- **THEN** the effective value for that invocation is the flag value, and the next invocation without the flag returns the project or user value

#### Scenario: Project settings do not leak across projects
- **WHEN** project A's `.devweft/config.json` sets a key and the user works in project B, which sets no such key
- **THEN** project B's effective value comes from its own file, the user file or defaults, never from project A

### Requirement: Project files only tighten trust settings
Each trust setting SHALL declare in the schema which direction is wider; a project file SHALL only tighten trust settings relative to the user file. (ADR-031; PRD DW-022)

#### Scenario: Schema declares the wider direction per trust setting
- **WHEN** the published schema is inspected
- **THEN** every trust setting declares which direction is wider, so the tighten-only check is mechanical

#### Scenario: Project narrows allowed runners
- **WHEN** the user file allows runners `{claude, codex}` and the project file allows only `{claude}`
- **THEN** effective runners are `{claude}` and `Config.explain` reports source `project`

#### Scenario: Project shrinks the egress allowlist
- **WHEN** the user egress allowlist has two hosts and the project file lists one of them
- **THEN** the effective allowlist is the project's single host

#### Scenario: Project lowers a budget
- **WHEN** the user budget ceiling is higher and the project file sets a lower ceiling
- **THEN** the effective ceiling is the lower project value

#### Scenario: Project makes approvals stricter
- **WHEN** the user file allows auto-approval for a tier and the project file requires manual approval for it
- **THEN** the effective approval mode is manual, from source `project`

### Requirement: Widening project values are ignored, reported and approval-bound
A project value wider than the user value SHALL be ignored and reported, and SHALL take effect only after local approval stored bound to the project and a hash of the widening values. (ADR-031; PRD DW-023)

#### Scenario: Widening runners are ignored and reported
- **WHEN** the project file adds a runner the user file does not allow
- **THEN** effective runners stay at the user value and `Config.explain` reports `ignoredWidening` for that key

#### Scenario: Widening egress is ignored and reported
- **WHEN** the project file adds an egress host absent from the user allowlist
- **THEN** the host is not effective and the widening is reported

#### Scenario: Widening a budget is ignored and reported
- **WHEN** the project budget ceiling is higher than the user ceiling
- **THEN** the effective ceiling remains the user value and the widening is reported

#### Scenario: Widening approvals is ignored and reported
- **WHEN** the project file enables auto-approval where the user requires manual approval
- **THEN** the effective mode remains manual and the widening is reported

#### Scenario: A fresh clone grants nothing extra
- **WHEN** a freshly cloned repository's project file widens trust settings and no local approval is recorded
- **THEN** every effective trust setting equals the user-file value and each widening is reported

#### Scenario: Local approval bound to the widening hash takes effect
- **WHEN** the user approves the widening locally
- **THEN** an approval is stored bound to the project and the hash of the widening values, and the effective value becomes the approved project value while those values are unchanged

#### Scenario: Changed widening values ask again
- **WHEN** the widening values change after approval, so the hash differs
- **THEN** the stored approval no longer applies and the widening is ignored and reported again

#### Scenario: Approval does not transfer to another project
- **WHEN** widening was approved for project A and project B has the same widening values with no approval recorded
- **THEN** project B's widening is ignored and reported

### Requirement: Config commands validate before writing
`devweft config get|set|unset|explain [--project]` SHALL edit the user file, or the project file with `--project`, validating before writing; a rejected write SHALL leave the target file unchanged. Values SHALL be parsed per the schema kind (string, number, boolean, string-enum, string-array). (ADR-031; PRD DW-022)

#### Scenario: Setting a valid user value
- **WHEN** `devweft config set <key> <valid-value>` runs without `--project`
- **THEN** `<config>/config.json` holds the new value and `config get <key>` returns it as the effective value

#### Scenario: Setting with --project targets the project file
- **WHEN** `config set` runs with `--project` in a repository root
- **THEN** `.devweft/config.json` holds the new value and `<config>/config.json` is unchanged

#### Scenario: Invalid set is refused and the file is unchanged
- **WHEN** `config set` names an unknown key, an invalid value or a secret key
- **THEN** the command fails naming the target file and key path, and the target file content is unchanged

#### Scenario: Unset falls back to the next layer
- **WHEN** a key is unset from the user file and no project file sets it
- **THEN** `config get <key>` returns the built-in default

#### Scenario: Explain reports value, source and widening
- **WHEN** `config explain <key>` runs for a key whose project value widens a trust setting
- **THEN** output names the effective value, its source layer, and the ignored widening with its hash

### Requirement: One validation path for CLI and web UI
The web UI and CLI SHALL change settings through the same validation, precedence and tighten-only checks; no surface may bypass them. (ADR-031; PRD DW-022)

#### Scenario: Web UI invalid setting is rejected like a CLI write
- **WHEN** the web UI submits a setting value the schema rejects
- **THEN** the submission is rejected with the same file and key-path error and no file is written

#### Scenario: Web UI cannot bypass the tighten-only rule
- **WHEN** the web UI writes a project-file value that widens a trust setting
- **THEN** the widening is ignored and reported exactly as for a CLI-loaded project file

### Requirement: M1 key inventory, defaults and widening-hash approval binding
The published schema SHALL declare every M1 key with its built-in default and, for each trust setting, which direction is wider; widening project values SHALL be approved only through a binding of project and a hash of the widening values. (ADR-031; PRD DW-022, DW-023)

#### Scenario: Every trust setting declares a wider direction
- **WHEN** the published schema document is inspected
- **THEN** `allowedRunners`, `egressAllowlist`, `budgetCeiling`, `approvalMode`, `spendPolicy` and `preset` each declare the wider direction (set growth, higher number, or order position), so the tighten-only check is mechanical

#### Scenario: Approval bound to the widening hash takes effect
- **WHEN** widening values exist and the injected approver approves the (project, hash) binding for exactly those values
- **THEN** the project values become effective from source `project`, and `explain` reports the widening as approved

#### Scenario: Changed widening values lose the approval
- **WHEN** a widening value changes after approval, so the hash differs
- **THEN** the stored approval no longer applies and the widening is ignored and reported again

#### Scenario: Approval does not transfer to another project
- **WHEN** widening was approved for project A and project B has the same widening values with no approval recorded for B
- **THEN** project B's widening is ignored and reported

#### Scenario: Unknown schema identifier is rejected
- **WHEN** a config file declares a `"$schema"` other than the published v1 identifier
- **THEN** validation fails naming that file, and none of its values become effective

### Requirement: M2 key inventory for catalogue refresh and gateway
The schema SHALL declare `catalogueRefresh` (boolean, default false, wider direction `true`) and `gatewayBaseUrl` (string, default empty meaning no gateway). `gatewayBaseUrl` SHALL be user-level only: a project file value is ignored and reported, and a non-loopback URL fails validation. Neither key holds a credential (ADR-021, ADR-031; DW-011, DW-023).

#### Scenario: Defaults keep refresh and gateway off
- **WHEN** no config file sets `catalogueRefresh` or `gatewayBaseUrl`
- **THEN** `config explain` reports `catalogueRefresh` false and `gatewayBaseUrl` empty from source `default`

#### Scenario: Project file cannot widen catalogue refresh
- **WHEN** the user config sets `catalogueRefresh` false and a project file sets it true
- **THEN** the project value is ignored and reported as widening, and the effective value stays false

#### Scenario: Project file cannot set the gateway
- **WHEN** a project file sets `gatewayBaseUrl`
- **THEN** the value is ignored and reported, and the effective value comes from the user config or the default

#### Scenario: Non-loopback gateway URL is rejected
- **WHEN** `config set gatewayBaseUrl https://example.com` is run
- **THEN** validation fails naming the key, and nothing is written

### Requirement: maxWorkers caps parallel workers
The configuration SHALL provide `maxWorkers`, a positive integer with default 2, that caps parallel worker attempts. A repository file MAY only lower it. (ADR-031; DW-021)

#### Scenario: Repository file cannot raise the cap
- **WHEN** the user file sets `maxWorkers` to 4 and the repository file sets 8
- **THEN** the effective value is 4 and a widening issue is reported

#### Scenario: Default cap
- **WHEN** no file sets `maxWorkers`
- **THEN** the effective value is 2

### Requirement: stallMinutes sets the worker stall threshold
The configuration SHALL provide `stallMinutes`, a positive integer with default 15, the idle time after which a running attempt is treated as stalled. A repository file MAY only raise it, never lower it below the user value. (ADR-031; DW-005)

#### Scenario: Default stall threshold
- **WHEN** no file sets `stallMinutes`
- **THEN** the effective value is 15

### Requirement: Preset-derived effective defaults obey the tighten-only rule

The effective `spendPolicy`, `learning` and `maxWorkers` values SHALL be derived from the effective `preset` at the layer the preset came from, unless a layer sets the key directly, and a project-derived value that widens the user value SHALL be refused and reported exactly like a directly-set project value. (DW-021; ADR-031)

#### Scenario: Student preset sets free-only spend and learning on

- **WHEN** the user file sets `preset: student` and neither file sets `spendPolicy` or `learning` directly
- **THEN** the effective spend policy is `free-only`, the learning layer is on, and `Config.explain` reports source `user` for both keys

#### Scenario: Standard preset keeps the learning layer off and writes no spend value

- **WHEN** the user file sets `preset: standard` and neither file sets `spendPolicy` or `learning` directly
- **THEN** the effective learning layer is off, the effective spend policy is the built-in default, and `Config.explain` reports source `user` for the learning key only

#### Scenario: A preset value stays individually overridable

- **WHEN** after a user-level `preset: student` the user file sets the learning layer off
- **THEN** the effective learning layer is off, and `Config.explain` reports source `user` for the learning key

#### Scenario: The learning layer is off by default outside the student preset

- **WHEN** no preset is applied and no file sets the learning key
- **THEN** the effective learning layer is off

#### Scenario: Student preset turns the learning layer on

- **WHEN** preset `student` is applied and no higher-precedence value sets the learning key
- **THEN** the effective learning layer is on

#### Scenario: The learning layer can be turned on under the standard preset without changing spend

- **WHEN** the user sets the learning key on while preset `standard` is in effect
- **THEN** the learning layer is on and the spend policy is unchanged

#### Scenario: Project preset attempting to widen spend is ignored

- **WHEN** the user policy is `free-only` and a project file sets `preset: standard`, which would set a wider spend policy
- **THEN** the effective spend policy stays `free-only`, the widening is reported, and no paid model becomes eligible through the preset

#### Scenario: Project file tightening spend through a preset takes effect

- **WHEN** the user policy is `budget` and a project file sets `preset: student`
- **THEN** the effective spend policy is `free-only` and `Config.explain` reports source `project`

#### Scenario: Project preset does not bypass tighten-only approval

- **WHEN** a project-file preset widens a trust setting and no local approval bound to those values is recorded
- **THEN** the user value stays effective and the widening is reported, exactly as for a directly set project value

### Requirement: The roles key holds RolesConfig and tightens only
The schema SHALL declare a `roles` key holding the RolesConfig object (version 1, six role assignments); a project file SHALL only tighten it relative to the user file — no wider chain, looser rule, or re-enabled role — and wider project values SHALL be ignored and reported. (ADR-031; ADR-041 decision 6; DW-022)

#### Scenario: Project roles tighten a chain
- **WHEN** the user chain for coder is `a/x, b/y` and the project chain is `a/x`
- **THEN** the effective coder chain is `a/x` from source `project`

#### Scenario: Project roles widening a chain is ignored and reported
- **WHEN** the project coder chain adds a model absent from the user chain and no approval is recorded
- **THEN** the effective chain stays the user value and the widening is reported

#### Scenario: Project cannot loosen a role rule
- **WHEN** the user sets coder `freeOnly: true` and the project sets `freeOnly: false`
- **THEN** the effective rule stays `true` and the widening is reported

#### Scenario: Malformed roles values fail validation
- **WHEN** a config file sets `roles` with a negative ceiling, an unknown role, or a chain entry without provider/model shape
- **THEN** validation fails naming the key path, and none of its values become effective

### Requirement: editor.command names the user's editor, user layer only
The schema SHALL declare an `editor.command` string key (default empty, meaning unset) holding the argv used to open project files in the user's editor; it SHALL be user-only — a project-file value is ignored and reported, like `gatewayBaseUrl` — and SHALL hold no credential. (ADR-031; DW-014, DW-023; UF-12)

#### Scenario: Defaults keep the editor unset
- **WHEN** no config file sets `editor.command`
- **THEN** `config explain editor.command` reports empty from source `default`

#### Scenario: Project file cannot set the editor
- **WHEN** the user config leaves `editor.command` unset and a project file sets it
- **THEN** the value is ignored and reported, the effective value stays empty, and Open-in-editor stays refused

#### Scenario: User value takes effect
- **WHEN** the user sets `editor.command` in the user file
- **THEN** `Config.explain` reports source `user` and the open endpoint accepts requests

### Requirement: Recipe apply updates user allowedRunners through validated setter
When a recipe apply confirms overlay entries, the controller SHALL merge each entry's `provider/model` key into user `allowedRunners` through the validated config setter (`setConfigValue`), preserving existing entries and rejecting invalid updates without modifying `config.json`. (ADR-031, ADR-041; DW-005, DW-022)

#### Scenario: Confirmed recipe apply expands user allowedRunners
- **WHEN** `devweft recipe apply <id> --confirm-overlay` applies overlay entries not yet in `allowedRunners`
- **THEN** `<config>/config.json` includes the union of existing `allowedRunners` and the overlay `provider/model` keys

#### Scenario: Duplicate or already-listed runner keys are not duplicated
- **WHEN** all overlay `provider/model` keys are already present in `allowedRunners`
- **THEN** `config.json` is left unchanged without duplicate entries

### Requirement: Router configuration keys

The system SHALL define user-only keys `routerEnabled` (boolean, default true), `routerPort` (number, default 42107, 1024–65535) and `routerSignalsRefresh` (boolean, default false). A project file SHALL NOT set or widen any of them. (DW-023; ADR-031, ADR-045)

#### Scenario: Project file cannot move the router

- **WHEN** a repository config sets `routerPort` or `routerSignalsRefresh: true`
- **THEN** the value is ignored with a user-only warning and the user value stays in effect

#### Scenario: Invalid port

- **WHEN** the user sets `routerPort` to 80
- **THEN** validation refuses it with the allowed range

### Requirement: Confirmed project checks
DevWeft SHALL propose test, lint and build commands from project files and SHALL run only commands the person confirmed for that project; a changed command SHALL need confirmation again (DW-022, ADR-023).

#### Scenario: Unconfirmed command
- **WHEN** a detected command has not been confirmed
- **THEN** it never runs and the gate reports no checks configured

### Requirement: AI review off by default
The optional AI review of a task diff by the reviewer role SHALL be off by default per project and SHALL follow the project spend policy (ADR-021).

#### Scenario: Free-only project
- **WHEN** AI review is on and the reviewer chain has only paid or unknown-price models
- **THEN** the review is skipped with the free-only reason and the task still reaches human review
