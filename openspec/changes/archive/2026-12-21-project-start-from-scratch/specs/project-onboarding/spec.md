## ADDED Requirements

### Requirement: A project can be started from scratch on request (DW-003, DW-009, DW-015; ADR-018, ADR-020)

`POST /v1/projects` with `create: true` SHALL make a missing folder whose parent exists, initialise a git repository in a folder that is not one, and give a repository with no commit one empty first commit on the target branch. It SHALL NOT stage, move or change existing files, SHALL NOT add a commit to a repository that already has one, and SHALL leave no new folder when it refuses or fails. Without `create`, a missing or non-git path SHALL still be refused and nothing SHALL be made.

#### Scenario: A new folder becomes a registered project

- **WHEN** a local caller posts `create: true` for a path that does not exist, with target branch `trunk`
- **THEN** the folder exists with one commit on `trunk`, and the project is registered

#### Scenario: Existing files are kept

- **WHEN** a local caller posts `create: true` for a non-git folder that holds `main.py`
- **THEN** the repository has one commit and `main.py` is still untracked

#### Scenario: Without the flag nothing changes

- **WHEN** a caller posts a missing path or a non-git folder without `create`
- **THEN** the controller returns `400`, makes no folder and runs no `git init`

#### Scenario: A refusal leaves nothing behind

- **WHEN** a caller posts `create: true` with a missing parent, an invalid branch, or an id that is already registered
- **THEN** the controller returns `400` or `409` and no new folder exists

### Requirement: The CLI and web UI can start a project from scratch (DW-003, DW-015; ADR-019, ADR-020)

`devweft project add <id> <path> --create` and the web register form's "Start a new project here" option SHALL send `create: true`; they SHALL send it only when chosen.

#### Scenario: CLI start from scratch

- **WHEN** the user runs `devweft project add fresh /abs/new-dir --create`
- **THEN** the project is registered and `/abs/new-dir/.git` exists

#### Scenario: Web body carries the option only when on

- **WHEN** the form body is built with the option off
- **THEN** it has no `create` field
