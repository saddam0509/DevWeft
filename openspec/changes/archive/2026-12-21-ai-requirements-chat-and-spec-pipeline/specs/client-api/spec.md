## ADDED Requirements

### Requirement: Persistent multi-turn requirements chat via dual adapter (DW-003, DW-005, DW-011, DW-023; ADR-015, ADR-018, ADR-021)
The controller SHALL store ideation chat sessions and messages durably and route turns through either a configured HTTP endpoint (OpenAI/Anthropic-compatible) or an installed native agent CLI, refusing ineligible paid routes under `free-only` policy.

#### Scenario: Conversation persists and routes via fake HTTP adapter
- **WHEN** a user creates an ideation session and sends a message against an eligible loopback endpoint
- **THEN** both user and assistant messages persist in the store and survive reopening

#### Scenario: Unknown-price route is refused under free-only policy
- **WHEN** a session targets an unreviewed paid model while `free-only` policy is active
- **THEN** the controller returns a clear policy refusal and makes zero upstream calls

### Requirement: Ideation session exports a safe project BRS/PRD document (DW-015, DW-022; ADR-017)
Users SHALL export a chat session to `docs/requirements/<slug>.md` inside the registered project root, refusing path escapes and preserving existing files unless overwritten explicitly.

#### Scenario: Path traversal slug is rejected
- **WHEN** a caller supplies `../../outside` as the export slug
- **THEN** the controller refuses the export with `400` and writes nothing

### Requirement: Drafted OpenSpec change is validated strictly before syncing tasks (DW-022; ADR-036)
The pipeline SHALL scaffold an OpenSpec change under `openspec/changes/<slug>/`, run deterministic strict validation, and sync approved tasks only through the existing `specSync` contract.

#### Scenario: Invalid generated change surfaces validation errors
- **WHEN** a drafted OpenSpec change fails `openspec validate --strict`
- **THEN** the response reports the validation issues and creates zero controller tasks

#### Scenario: Validated task sync links controller tasks and updates both sides
- **WHEN** a validated change is synced and its `tasks.md` has dotted-decimal items without controller tasks
- **THEN** the controller creates or links one controller task per item and updates linked task titles from `tasks.md`
- **AND** controller task status changes commit the matching checkbox update in `tasks.md` through specSync
