## ADDED Requirements

### Requirement: Learning paths are case data with registered checks

The system SHALL load each learning case from a schema-validated case file holding its story, stakeholders, stages, hints and glossary. A stage check SHALL name a registered engine check; a case that names an unknown check or fails the schema SHALL be refused with the reason and never partly loaded. (DW-026; ADR-028)

#### Scenario: Valid case loads

- **WHEN** the flagship case file is loaded
- **THEN** its ten stages are listed in order with their check names

#### Scenario: Unknown check is refused

- **WHEN** a case file references a check that the engine does not register
- **THEN** the case is refused with the check name and no stage of it is shown

### Requirement: Stages pass only on the learner's real artefacts

A stage SHALL be marked passed only when its check passes on the learner's own project (for example an OpenSpec change validates, a commit reached the learner's remote, tests pass, a URL responds). A failing check SHALL show what was checked and why it failed, and SHALL leave the stage open. (DW-026, DW-021)

#### Scenario: Requirements stage checks OpenSpec

- **WHEN** the learner's OpenSpec change fails strict validation
- **THEN** the stage stays open and shows the validator's messages

#### Scenario: Ship stage checks the live URL

- **WHEN** the learner's hosting URL does not respond within the timeout
- **THEN** the stage stays open with "no response from <url>" and no retry loop runs

### Requirement: Research stage uses free models or scripted answers

Stakeholder interviews SHALL run only on a model eligible under the spend policy. With no eligible model, the system SHALL answer from the stakeholder's scripted topics and say so. Uploaded research notes SHALL stay in the local project and SHALL NOT be sent to a model unless the learner chooses to. (DW-026, DW-023; ADR-021, ADR-035)

#### Scenario: No eligible model

- **WHEN** the learner interviews the building manager and no model is eligible
- **THEN** scripted answers are shown, labelled "scripted (no free model available)", and no provider call is made

#### Scenario: Uploaded notes stay local

- **WHEN** the learner uploads research notes
- **THEN** they are stored in the project and no network request carries their content

### Requirement: Build coaching keeps the learner in charge

The learner's instruction SHALL be sent as written unless the learner picks the suggested rewrite. At most one suggestion SHALL be shown, with its reason. Each resulting change SHALL get an explanation record labelled as model output. (DW-026, DW-021; ADR-021)

#### Scenario: Learner keeps their own wording

- **WHEN** a suggestion is shown and the learner runs their original instruction
- **THEN** the original text is what reaches the worker

### Requirement: Guided and professional modes share the same checks

Guided mode SHALL show hints, glossary terms at first use and explanations; professional mode SHALL hide them. Both modes SHALL apply the same checks, and switching mode SHALL keep progress. (DW-026, DW-022)

#### Scenario: Switching mode keeps progress

- **WHEN** a learner who passed four stages switches from guided to professional
- **THEN** the same four stages remain passed and hints are hidden

### Requirement: Flagship case is the apartment complaints app

The first shipped case SHALL be the apartment complaints story: residents' WhatsApp reports, a manager losing track, no-show repairs and forgotten payments. Its build target SHALL be an installable web app with users, a complaint form, status, cost and follow-up, Google Sheets/Drive data and backup, and free static hosting. (DW-026, DW-023)

#### Scenario: Flagship case is listed first

- **WHEN** the Learn view opens with no progress
- **THEN** "Apartment complaints" is the first case, marked zero cost

### Requirement: Progress is local and private

Learning progress, answers and uploads SHALL be stored locally per learner and project, never sent as telemetry, and removable by the learner. (DW-026; ADR-035)

#### Scenario: Reset progress

- **WHEN** the learner resets a case
- **THEN** its stored progress is removed and the learner's project files are untouched
