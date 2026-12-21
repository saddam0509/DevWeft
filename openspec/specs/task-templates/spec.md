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

### Requirement: The owner can keep their own task templates (DW-009, DW-021, DW-024; ADR-018)

The controller SHALL store the owner's templates in a file under its data root and list them after the bundled ones, each with a `source` of `bundled` or `user`. A template SHALL need a slug id, title, description, objective and acceptance criteria, at most 8000 characters per field, and at most 100 templates. A bundled id SHALL NOT be created, changed or removed.

#### Scenario: A created template is listed and fetched

- **WHEN** a local caller creates template `release-notes`
- **THEN** the list shows the four bundled templates and then `release-notes` with source `user`, and `GET /v1/task-templates/release-notes` returns it

#### Scenario: Bundled and duplicate ids are refused

- **WHEN** a caller creates `bugfix`, updates `feature`, removes `docs`, or creates a duplicate id
- **THEN** the controller returns `409` and the file is unchanged

#### Scenario: A bad shape or unknown id is refused

- **WHEN** a caller posts an id with spaces, or updates or removes an id that does not exist
- **THEN** the controller returns `400` for the shape and `404` for the unknown id

#### Scenario: Update raises the version

- **WHEN** a caller updates their template
- **THEN** the version goes up by one and the new fields are returned

### Requirement: Template writes need local scope and leave an audit trail (DW-021, DW-022; ADR-018)

`POST`, `PUT` and `DELETE` on `/v1/task-templates` SHALL need local scope; an unadmitted caller SHALL be refused before any file change. Each successful write SHALL append an audit event: `task-template-created`, `task-template-updated` or `task-template-removed`.

#### Scenario: A write without a token is refused

- **WHEN** a caller posts a template with no token or a wrong token
- **THEN** the controller returns `401` and no template file exists

#### Scenario: Writes are audited

- **WHEN** a caller creates, updates and removes a template
- **THEN** the three audit events exist in that order

### Requirement: The CLI and web UI manage the owner's templates (DW-009, DW-021; ADR-019, ADR-020)

`devweft templates list|show|add|update|remove` and the web New-task dialog SHALL use the same routes. The dialog SHALL offer update and delete only for a template whose source is `user`. A refusal SHALL show the controller's message and keep the user's edits.

#### Scenario: CLI add sends one body

- **WHEN** the user runs `devweft templates add mine --title T --description D --objective O --acceptance A`
- **THEN** one `POST /v1/task-templates` is sent with those fields and the id

#### Scenario: Usage errors send nothing

- **WHEN** the user runs `devweft templates add` with no id, or `--file` names a missing file
- **THEN** the command exits 2 and no request is sent

#### Scenario: Bundled templates have no update or delete control

- **WHEN** the dialog shows a bundled template as picked
- **THEN** "Save as template" shows and "Update template" and "Delete template" do not
