# Controller delta

## ADDED Requirements

### Requirement: A pre-built architecture names the architect, its backups and the workers

The system SHALL ship a valid architecture description with an architect, an
ordered backup list, workers and reviewers, each holding a `light`, `standard`
and `deep` model key. The default SHALL be Claude as the architect, Codex as the
backup and a free worker. The file `architecture.json` in the config root SHALL
be editable, an invalid file SHALL be refused with its issues, and an unlisted
model key SHALL never be selected. (ADR-041; PRD DW-011)

#### Scenario: The default architecture is valid

- **WHEN** the architecture view runs with no `architecture.json`
- **THEN** it reports the built-in source, Claude as the architect, Codex as the
  backup and one free worker, and no validation issue

#### Scenario: An invalid architecture is refused

- **WHEN** `architecture.json` lacks the required sections
- **THEN** the command lists each issue, exits with a failure and applies no plan

#### Scenario: An unlisted model is not invented

- **WHEN** no ladder key is in the candidate list
- **THEN** the plan reports no active architect and says no architect model is
  listed; no model name is chosen for it

### Requirement: The model step follows the task weight

The system SHALL classify a task as `trivial`, `small`, `standard`, `heavy` or
`critical` from its stored objective, acceptance criteria, skills, dependencies,
attempt count and labels, using explainable signals only. It SHALL map the
weight to a ladder step, with `trivial` and `small` on the light step and
`heavy` and `critical` on the deep step by default, and SHALL NOT call a model.
(PRD DW-011; ADR-021)

#### Scenario: A typo does not run on the deepest model

- **WHEN** a task objective is "Fix typo in README" and Opus is the architect's
  deep step
- **THEN** the plan chooses the architect's light model and reports the `light`
  step

#### Scenario: A critical task runs on the deep model

- **WHEN** the objective and labels name security and a migration, with many
  acceptance lines
- **THEN** the weight is `critical` and the plan chooses the deep step

### Requirement: A limit-paused architect hands over to its backup and comes back

When the primary architect's provider is limit-paused, the system SHALL make the
first available backup active, record the primary's reset as the hand-back time
and report both in one note. The primary SHALL be active again once the clock
passes the reset. With no architect model available it SHALL report that state.
(PRD DW-006, DW-008; ADR-021)

#### Scenario: The backup takes over during a limit

- **WHEN** the Claude provider is paused until a known time and Codex is listed
- **THEN** the active architect is Codex on its deep model, the plan says it is
  on a backup, and the hand-back time equals the pause end

#### Scenario: The architect returns automatically

- **WHEN** the clock has passed the recorded pause end
- **THEN** the active architect is the primary again and no hand-back time is
  reported

### Requirement: Architecture and review work launch on the plan

When a task's role is `architect` or `reviewer`, the system SHALL launch it on
the active architect's model for its weight: the primary when available, else
the first available backup. It SHALL record one `architect-launch` event with
the tier, model, weight, step, backup state and hand-back time. (PRD DW-011)

#### Scenario: A reviewer task runs on the backup during a limit

- **WHEN** the Claude account is limit-paused and an `architect` task with a
  trivial objective is dispatched
- **THEN** the launch uses the Codex light model, records `onBackup: true` and
  the pause end as `handbackAt`, and the task runs

#### Scenario: The primary leads again after the pause

- **WHEN** the pause has ended and another architecture task is dispatched
- **THEN** the launch uses the Claude primary, records `onBackup: false` and no
  hand-back time

### Requirement: An architecture launch is never guessed

The system SHALL rebuild the plan from the recorded pauses at each launch, so
the hand-back to the primary follows the clock without a restart. It SHALL
refuse the launch and name the reason when `architecture.json` is invalid or no
architect model is listed. (PRD DW-006)

#### Scenario: No architect model means no launch

- **WHEN** no ladder model of the active architect is in the candidate list
- **THEN** the launch is refused with reason `no-architect-model` and no worker
  starts

### Requirement: The architecture view is read-only

The `devweft architect status` command SHALL read the architecture file, the
listed candidate keys and the recorded pauses without writing the store or the
config, and SHALL support `--weight` and `--json`. (ADR-017)

#### Scenario: The view writes nothing

- **WHEN** the view runs against a store with a recorded pause
- **THEN** it reports the pause and the plan, and the store bytes and rows are
  unchanged
