## ADDED Requirements

### Requirement: Windows npm CLI shims resolve through their PATHEXT variant
On Windows, the quality-tools PATH lookup SHALL prefer the runnable PATHEXT
variant (`<name>.cmd`, `.exe`, `.bat`, ...) over the extensionless POSIX shell
shim that npm writes beside it, and SHALL start `.cmd`/`.bat` shims through
`cmd.exe` with an argv array (no shell). An `openspec init`, OpenSpec status,
Graphify build or tool install SHALL NOT fail with `spawn ...\openspec ENOENT`
on a machine where the npm-installed CLI works in a terminal. (DW-005, DW-022,
DW-023; ADR-020, ADR-023)

#### Scenario: OpenSpec init finds the npm shim on Windows
- **WHEN** a project is registered on Windows in a repository without an `openspec/` folder and `openspec.cmd` is on PATH
- **THEN** `findOnPath('openspec')` returns the `.cmd` path and `openspec init . --tools none` creates the folder without an ENOENT warning

#### Scenario: Extensionless POSIX shim is skipped on Windows
- **WHEN** the npm global prefix contains both `openspec` (extensionless) and `openspec.cmd`
- **THEN** the lookup returns `openspec.cmd` on Windows and the extensionless file on POSIX

#### Scenario: A .cmd tool runs without a shell string
- **WHEN** a `.cmd` shim is started by the quality-tools runner on Windows
- **THEN** `cmd.exe /d /s /c <shim> <args...>` runs with `shell: false`, and no Node DEP0190 warning is emitted

### Requirement: Generated OpenSpec files stay out of git status on Windows
When project registration runs `openspec init`, the local `.git/info/exclude`
entries for the generated files SHALL use `/` separators on every platform, so
a freshly registered project has a clean work tree and the first `task plan`
is not refused as dirty. (DW-005, DW-022; ADR-036)

#### Scenario: Registering a new project on Windows leaves the tree clean
- **WHEN** a project is registered on Windows and `openspec init` creates `openspec/config.yaml` and the `.gitkeep` files
- **THEN** `.git/info/exclude` lists `/openspec/config.yaml` (not `/openspec\config.yaml`), `git status --porcelain` is empty, and `devweft task plan` commits its spec without a dirty-tree refusal
