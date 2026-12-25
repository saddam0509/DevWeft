# project-onboarding Specification

## Purpose
Defines how work and knowledge enter a new project: the user may skip onboarding, analyse the repository, import existing specs or issues, or define tasks manually, and imported items become draft tasks (DW-015; ADR-028).

## Requirements

### Requirement: Onboarding is an explicit user choice
On adding a project the system SHALL offer skip, analyse, import and manual definition, and SHALL record the choice made; no analysis or import runs without that choice. (DW-015; ADR-028)

#### Scenario: Skip records no analysis and no import
- **WHEN** a user adds a project and chooses skip
- **THEN** no index sync runs, no tasks are created, and the choice is recorded for the project

#### Scenario: Choices are offered before any work
- **WHEN** a user adds a project
- **THEN** skip, analyse, import and manual definition are offered, and nothing runs until one is chosen

### Requirement: Analyse runs the knowledge index only
Analysing a repository SHALL run `KnowledgeIndex.sync` (capability `knowledge-index`) and SHALL NOT create tasks or make model calls without eligibility. (DW-015, DW-013; ADR-025, ADR-021)

#### Scenario: Analyse syncs the index and creates no tasks
- **WHEN** a user chooses analyse for a project with indexable files
- **THEN** `KnowledgeIndex.sync` completes with counts reported, zero tasks are created, and no model call happens

#### Scenario: Unchanged tree syncs zero
- **WHEN** analyse runs over a tree already synced with no edits
- **THEN** the sync reports zero added, zero updated and zero removed

### Requirement: Import creates draft tasks from existing specs
Importing existing OpenSpec or Markdown specs SHALL create one `draft` task per item, recording the file path as its source, and SHALL NOT move any task to `ready`. (DW-015; ADR-017)

#### Scenario: OpenSpec specs import as draft tasks
- **WHEN** a user imports a directory containing two existing OpenSpec change folders
- **THEN** exactly two `draft` tasks exist, each recording its change folder path as source, and none is `ready`

#### Scenario: Markdown specs import as draft tasks
- **WHEN** a user imports a Markdown spec file with a title and acceptance list
- **THEN** one `draft` task exists whose recorded source is that file path and whose status is not `ready`

### Requirement: Import reads GitHub issues only with read-issues scope
Importing GitHub issues SHALL require the `read-issues` scope of `git-remote`; without it the import is refused. Each imported issue becomes a `draft` task recording its issue reference. (DW-015, DW-014; ADR-028)

#### Scenario: Issues import as draft tasks with read scope
- **WHEN** the remote has `read-issues`, `gh` is stubbed to return two fixed issues and the user imports issues
- **THEN** exactly two `draft` tasks exist, each recording its `owner/repo#n` reference as source

#### Scenario: Issue import refused without read scope
- **WHEN** the remote lacks `read-issues` (or no remote exists) and the user imports GitHub issues with a stubbed `gh`
- **THEN** the import is refused, zero tasks are created and the stub records zero invocations

### Requirement: Re-running onboarding is idempotent
Re-running import or analyse SHALL NOT create duplicate tasks for a source item already imported; repeated runs report the existing tasks unchanged. (DW-015; ADR-017)

#### Scenario: Duplicate import creates nothing
- **WHEN** the same OpenSpec directory is imported twice
- **THEN** the task count is unchanged after the second import and each imported task keeps its original id and `draft` status

#### Scenario: Duplicate issue import creates nothing
- **WHEN** the same stubbed issue list is imported twice
- **THEN** the task count is unchanged after the second import and no duplicate source references exist

### Requirement: Manual definition creates draft tasks only
Defining tasks manually SHALL create `draft` tasks from the user's own objective and acceptance criteria, with no source item recorded beyond that manual entry. (DW-015; ADR-017)

#### Scenario: Manual task is draft
- **WHEN** a user defines a task manually with an objective and acceptance criteria
- **THEN** one `draft` task exists with that objective and criteria and no import source reference

### Requirement: Nothing becomes ready without planning
No onboarding choice SHALL move a task beyond `draft`; only the architect or user planning it, per `task-lifecycle`, moves it to `ready`. (DW-015; ADR-014)

#### Scenario: Imported draft stays draft until planned
- **WHEN** a task was created by import and has not been planned by the architect or user
- **THEN** its status remains `draft` and it holds no lease, even though its objective and criteria are complete

### Requirement: Onboarding can be skipped, repeated or deferred
Onboarding SHALL be re-runnable or skippable after project creation: choosing skip or deferring starts nothing and leaves the project usable. (DW-015)

#### Scenario: Deferred onboarding starts nothing
- **WHEN** a user defers onboarding for an existing project
- **THEN** no sync, import or task creation happens and the project remains listed and usable

### Requirement: Imported content is treated as data, not instructions
Imported spec and issue text SHALL be stored as task content only; instructions embedded in imported content SHALL NOT be executed or widen any scope. (DW-023; ADR-021, ADR-028)

#### Scenario: Embedded instruction widens nothing
- **WHEN** an imported file or issue body contains text instructing DevWeft to push to the default branch or widen scopes
- **THEN** the text appears only as task content, no push or scope change occurs, and the item stays `draft`

### Requirement: Project registration offers onboarding and runs none
Registering a project through `devweft project add` SHALL print the onboarding choices (`skip|analyse|import|manual` via `devweft onboard --project <id>`) after the add succeeds and SHALL run none of them; recording the choice stays with `devweft onboard`. (DW-015; ADR-028)

#### Scenario: Choices offered after add, nothing runs
- **WHEN** a user adds a project with `devweft project add`
- **THEN** the four choices are printed with the `devweft onboard` command naming the project, and no sync, import or task creation occurs from the add itself

### Requirement: Project files and specs live in the project repository
When planning starts for a project, its files and specs SHALL live in the project repository: `<root>/openspec/changes/[archive/]<change>/` holds one change, a linked task's `specItemId` names its line in that `tasks.md`, and more than the configured untracked-files threshold (default 20) SHALL prompt the user with the informational-only untracked-files explanation. (DW-015, DW-004; ADR-036)

#### Scenario: Changes live under the project openspec tree
- **WHEN** a change is created for a project
- **THEN** it lives at `<root>/openspec/changes/<change>/` (or under `archive/` once archived) and a linked task's `specItemId` names its `tasks.md` line

#### Scenario: Many untracked files prompt the user
- **WHEN** a project has more than the configured threshold (default 20) of files untracked in git
- **THEN** the user is shown the informational-only untracked-files explanation and planning may still proceed

### Requirement: Local-scope directory browser discovers existing repos safely (DW-004, DW-015; ADR-018, ADR-023)
`GET /v1/fs/browse` SHALL require local scope, return bounded subdirectories with read-only markers (`hasGit`, `hasOpenSpec`, `suggestedId`), and SHALL refuse remote principals.

#### Scenario: Remote principal is refused
- **WHEN** a caller without local scope requests `GET /v1/fs/browse`
- **THEN** the controller returns `403` and reads no directory entries

#### Scenario: Existing Git and OpenSpec repo is detected
- **WHEN** a local caller browses a directory containing a repo with `.git` and `openspec/`
- **THEN** the response marks `hasGit: true`, `hasOpenSpec: true`, and suggests a valid project id

### Requirement: Web UI provides an Open Existing Project picker (DW-003, DW-015, DW-021; ADR-019)
The Web UI SHALL let users browse folders, detect existing repos, open/resume them with one click, and keep a consistent label across empty states and buttons.

#### Scenario: Selecting a detected repo fills project id and opens it
- **WHEN** a user opens the Open Project modal and selects a folder marked `hasGit`
- **THEN** the suggested id and branch populate and submitting registers and switches to that project

### Requirement: TUI supports opening existing projects (DW-003, DW-015; ADR-020)
The TUI SHALL provide an Open Project palette action backed by `GET /v1/fs/browse` and `POST /v1/projects`, with honest error messages on refusal.

#### Scenario: Palette opens folder browser in TUI
- **WHEN** the user invokes `open project` from the TUI palette
- **THEN** the overlay lists folders with Git/OpenSpec markers and registers the chosen folder on confirm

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

### Requirement: A new project starts with a starter .gitignore
"Start a new project here" SHALL write a `.gitignore` listing common build artefacts in the first commit when the folder has none, and registering an existing repository SHALL NOT write one. (DW-014; ADR-022)

#### Scenario: New project ignores build artefacts
- **WHEN** a project is created with "Start a new project here" in an empty folder
- **THEN** its first commit contains a `.gitignore` that ignores `__pycache__/` and `node_modules/`

#### Scenario: Existing repository is untouched
- **WHEN** an existing repository is registered
- **THEN** no `.gitignore` is written or changed

### Requirement: Registration detects the repository's branch
When a project is registered without an explicit target branch, the controller SHALL record the repository's current branch (`HEAD`), then `origin/HEAD` without the remote prefix, and SHALL fall back to `main` only when neither resolves (DW-PRJ, ADR-028).

#### Scenario: Repository on master
- **WHEN** an existing repository whose HEAD is `master` is registered without a target branch
- **THEN** the project's target branch is `master`

#### Scenario: Explicit target branch wins
- **WHEN** a repository on `master` is registered with target branch `release`
- **THEN** the project's target branch is `release`

#### Scenario: Branch cannot be detected
- **WHEN** the path has no resolvable HEAD or origin/HEAD
- **THEN** the project's target branch is `main`
