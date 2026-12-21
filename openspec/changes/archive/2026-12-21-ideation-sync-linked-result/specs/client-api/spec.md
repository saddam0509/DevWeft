## MODIFIED Requirements

### Requirement: Drafted OpenSpec change is validated strictly before syncing tasks (DW-022; ADR-036)
The pipeline SHALL scaffold an OpenSpec change under `openspec/changes/<slug>/`, run deterministic strict validation, and sync approved tasks only through the existing `specSync` contract. When a validated sync creates or links controller tasks and `specSync` reports no checkbox change, the response SHALL report `sync.status` as `linked` with the created and updated counts.

#### Scenario: Invalid generated change surfaces validation errors
- **WHEN** a drafted OpenSpec change fails `openspec validate --strict`
- **THEN** the response reports the validation issues and creates zero controller tasks

#### Scenario: Validated task sync links controller tasks and updates both sides
- **WHEN** a validated change is synced and its `tasks.md` has dotted-decimal items without controller tasks
- **THEN** the controller creates or links one controller task per item and updates linked task titles from `tasks.md`
- **AND** a freshly linked change with matching checkboxes reports `sync.status` as `linked` rather than `noop`
- **AND** controller task status changes commit the matching checkbox update in `tasks.md` through specSync
