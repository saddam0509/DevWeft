# project-files Specification

## Purpose
Local-scope, read-only access to a registered project's local files over the loopback API: a bounded, `.gitignore`-respecting tree with git status badges, a redacted preview, an editor open endpoint, and links from each file to the task or OpenSpec change that touched it (DW-003, DW-004, DW-014, DW-023, DW-024; ADR-017, ADR-018).

## ADDED Requirements

### Requirement: Project files are listed read-only and bounded
The system SHALL list a registered project's files from `git ls-files -z --cached --others --exclude-standard` in its `repositoryPath`, at most 200 entries per page keyed by the last sorted path, depth at most 32 and 50 000 scanned, with a `truncated` flag; a tree changing between pages may shift results across the boundary, and no file SHALL ever be written, moved, or deleted. (UF-12; DW-003, DW-004, DW-014; ADR-017, ADR-018)

#### Scenario: Tracked and untracked files listed, ignored files absent
- **WHEN** a local principal lists a project whose work tree has a tracked file, an untracked file, and a `.gitignore`d `.env`
- **THEN** the response carries the tracked and untracked entries and no `.env` entry, with `truncated: false`

#### Scenario: Keyset page boundary is explicit
- **WHEN** a project has more than 200 listable entries
- **THEN** the first page carries `truncated: true` and a cursor naming its last sorted path, and the next page resumes strictly after that path

#### Scenario: Tree change between pages is bounded, not silent
- **WHEN** a file is added between two page requests
- **THEN** results may shift across the boundary, each page still answers at most 200 entries, and no page claims a complete listing

#### Scenario: Non-git project is refused, not walked raw
- **WHEN** the named project path is not a git work tree
- **THEN** the request answers the error envelope naming the cause and no directory walk is performed

### Requirement: Paths never escape the project root
Every listed, previewed, or opened path SHALL be a member of the project's `git ls-files` set and resolve inside `repositoryPath` after normalisation and symlink resolution; preview SHALL open the file once, `fstat` it as a regular file, verify dev+inode against the realpath, and read at most 256 KiB + 1 byte, so a swap between check and read fails closed; all git runs SHALL use `hardenedGitArgs`. (UF-12; DW-023; ADR-017, ADR-018, ADR-023)

#### Scenario: Parent escape refused
- **WHEN** a listing or preview names `../outside.txt` or an absolute path
- **THEN** the request is refused, no content is returned, and the refusal is indistinguishable from a missing file

#### Scenario: Non-member path refused even when it exists
- **WHEN** a preview or open names `.env` or `.git/config`, which exist on disk but are not in the `git ls-files` set
- **THEN** the request is refused and nothing is read or spawned

#### Scenario: Symlink escape and non-regular files refused
- **WHEN** a path is a symlink whose target lies outside the root, or the opened entry is a FIFO, device, or socket
- **THEN** the request is refused exactly as an escape

#### Scenario: Swap between check and read fails closed
- **WHEN** the file at a checked path is replaced between resolution and open so dev+inode differ from the realpath
- **THEN** the preview refuses and no bytes from the replacement are returned

### Requirement: Entries carry git status and touching task links
Each listed entry SHALL carry `path`, `kind`, `sizeBytes` (null for directories), `gitStatus` (`clean|modified|staged|untracked|conflicted`, null when git cannot answer), and `touchedBy`: at most five `{taskId, change}` links, newest first, from live task branches and from integration records for merged tasks, with branch diffs cached by branch-head SHA and never recomputed per page; `change` comes only from stored task data, else null. (UF-12; DW-003, DW-014; ADR-017, ADR-028)

#### Scenario: Dirty file badged and linked
- **WHEN** a file is modified in the work tree and a task branch's diff includes it
- **THEN** its entry shows `gitStatus: modified` and a `touchedBy` link naming that task and its change when stored

#### Scenario: Merged task still linked after its branch is gone
- **WHEN** a task was integrated and its branch deleted, and an integration record names it for a listed file
- **THEN** its `touchedBy` link still appears from the integration record

#### Scenario: Diffs are cached by head SHA
- **WHEN** two listing pages are served with unchanged branch heads
- **THEN** no branch diff is recomputed for the second page

#### Scenario: No stored change mapping names no change
- **WHEN** a touching task has no stored change reference
- **THEN** its link carries `change: null` and no name is guessed from branches or directories

### Requirement: Preview is text-only, capped, and never shows a secret
`GET /v1/projects/:id/files/preview` SHALL refuse by name (`.env*`, `*.pem`, `*.key`, `id_*`, `*.p12`, `.npmrc`, `.netrc`) and by a raw-text scan of the whole text against `SECRET_PATTERNS` plus registered vault secrets — never `scanDiffText`, which sees only `+` lines — failing closed with `kind: secret`; at most 256 KiB returns with `truncated` beyond; binary returns `kind: binary`; survivors pass the shared redactor. (UF-12; DW-023, DW-021; ADR-033, ADR-041/2)

#### Scenario: Secret on an unchanged line is refused whole
- **WHEN** a tracked file contains a token-shaped string on a line a diff would only show as context
- **THEN** the preview answers `kind: secret` with no content field, and the file still appears in the tree with its git badge

#### Scenario: Named secret file refused even when tracked
- **WHEN** a tracked `.env.example` or `id_rsa` file is previewed
- **THEN** the preview is refused by name before any read, with `kind: secret` and no content

#### Scenario: Large text truncates honestly
- **WHEN** a text file exceeds 256 KiB
- **THEN** the preview returns the first 256 KiB with `truncated: true` and no silent omission

#### Scenario: Binary is named, never streamed
- **WHEN** an image or compiled file is previewed
- **THEN** the response is `kind: binary` with no content bytes

### Requirement: Open in editor goes through the controller
`POST /v1/projects/:id/files/open` (local scope) SHALL spawn the configured `editor.command` argv with `shell: false`, detached, passing the absolute path only after the same membership and containment checks as preview, and SHALL record an audit event; while `editor.command` is unset the request SHALL be refused naming `set editor.command`; both surfaces SHALL use this endpoint and no `vscode://` or other protocol link SHALL be offered. (UF-12; DW-003, DW-014; ADR-018, ADR-019)

#### Scenario: Unset editor refuses and spawns nothing
- **WHEN** an admitted local principal posts an open for a member file while `editor.command` is unset
- **THEN** the request is refused with a message naming `set editor.command` and no process is spawned

#### Scenario: Local open spawns the configured argv and is audited
- **WHEN** `editor.command` is configured and a local principal opens a member file inside the root
- **THEN** the configured argv is spawned shell-free and detached with the absolute path, and an audit event records project, path, and actor

#### Scenario: Non-member never reaches the editor
- **WHEN** an open names a path outside the `git ls-files` set or outside the root
- **THEN** the request is refused and no process is spawned
