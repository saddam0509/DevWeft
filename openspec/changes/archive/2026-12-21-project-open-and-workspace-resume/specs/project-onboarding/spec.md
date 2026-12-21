## ADDED Requirements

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
