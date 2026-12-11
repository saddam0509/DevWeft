# task-templates Specification

## Purpose
Ship a versioned bundled catalogue of task templates (`bugfix`, `feature`, `docs`, `investigate`) that fill draft title/objective/acceptance scaffolds for web New-task and CLI `task plan --template`, without marking ready, leasing a worker, or writing the store until an explicit create (DW-009, DW-024, DW-021; ADR-041, ADR-014, ADR-018).

## Requirements

### Requirement: Bundled task template catalogue

The system SHALL ship a versioned bundled catalogue of task templates, each with a stable id, human title, short description, objective scaffold, and acceptance-criteria scaffold (optional scope hints allowed). At minimum the ids `bugfix`, `feature`, `docs`, and `investigate` SHALL be present. Templates SHALL NOT mark a task ready, lease a worker, or write the store by themselves. (DW-009, DW-024, DW-021; ADR-041, ADR-014).

#### Scenario: Catalogue lists the four starter templates

- **WHEN** the catalogue is loaded
- **THEN** it includes `bugfix`, `feature`, `docs`, and `investigate`, each with non-empty title, objective scaffold, and acceptance scaffold

#### Scenario: Unknown template id is refused

- **WHEN** a client asks to fill or fetch a template id that is not in the catalogue
- **THEN** the operation fails with a clear not-found (or usage) error and no task row is written

### Requirement: Template fill into draft fields

Applying a template SHALL produce draft field values (title/objective/acceptanceCriteria and any optional scope hints) that a subsequent create call may send to `POST /v1/tasks`. Explicit caller overrides SHALL replace scaffold fields. Fill alone SHALL leave the store unchanged. (DW-009, DW-024; ADR-014, ADR-018).

#### Scenario: Fill then create writes one draft

- **WHEN** a principal with local scope fills `bugfix` and then creates a task with those fields plus a project id and task id
- **THEN** exactly one tasks row exists in `draft` with the filled objective and acceptance criteria

#### Scenario: CLI override wins over scaffold

- **WHEN** `task plan` is invoked with `--template feature` and an explicit `--objective`
- **THEN** the created draft uses the explicit objective, not the template scaffold

### Requirement: Read API for task templates

The controller SHALL expose a read-scope `GET /v1/task-templates` that returns the bundled catalogue (id, title, description, scaffolds) without secrets. Unadmitted callers SHALL be refused before any catalogue bytes. (DW-003, DW-022; ADR-018).

#### Scenario: Admitted read lists templates

- **WHEN** an admitted read-scoped caller GETs `/v1/task-templates`
- **THEN** the response lists the bundled templates with their public fields

#### Scenario: Unadmitted read is refused

- **WHEN** an unadmitted caller GETs `/v1/task-templates`
- **THEN** the controller returns the admission refusal envelope and no catalogue body
