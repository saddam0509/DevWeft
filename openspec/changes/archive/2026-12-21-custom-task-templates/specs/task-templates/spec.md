## ADDED Requirements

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
