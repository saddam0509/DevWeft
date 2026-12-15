# client-api delta — task ↔ OpenSpec synchronisation

## ADDED Requirements

### Requirement: Change metadata is served from the project tree
The API SHALL expose the project's OpenSpec changes (active and archived) as metadata read from `<root>/openspec/changes/` — name, `tasks.md` checkbox counts and the archived flag — behind the existing admission, and SHALL require a validated `changeName` (with optional `specItemId`) on manual task creation; the versioned contract and its bounds stay unchanged. (DW-003, DW-024, DW-004; ADR-018)

#### Scenario: Change list reads metadata from the project tree
- **WHEN** an admitted client requests the change list
- **THEN** each active and archived change is returned with its name, ticked/total counts from `tasks.md` and its archived flag, and no path outside the project root is read

#### Scenario: Link accepted on manual create
- **WHEN** an admitted manual task-create request carries a validated `changeName` (and optionally `specItemId`)
- **THEN** the created task records the link and the change's `tasks.md` gains (or creates) the line, or the request is refused with the shared error envelope

#### Scenario: Create without changeName is refused
- **WHEN** an admitted manual task-create request omits `changeName`
- **THEN** the request is refused with the shared error envelope and no task row or file is written

### Requirement: Spec sync endpoint is explicit
Specification↔task synchronisation SHALL be triggered only by an explicit request (the sync endpoint or `devweft spec sync`), SHALL report per-change checkbox counts, and SHALL NOT start a file watcher by default; the endpoint sits behind the same admission as every other route. (DW-003, DW-004; ADR-018)

#### Scenario: Sync rewrites checkboxes and reports counts
- **WHEN** an admitted client requests a sync for a change
- **THEN** the response carries that change's ticked/total counts after reconciliation, and no watcher is started

#### Scenario: Unadmitted sync is refused
- **WHEN** a request without valid admission asks for a sync
- **THEN** it is refused with the shared error envelope and no file is read or written
