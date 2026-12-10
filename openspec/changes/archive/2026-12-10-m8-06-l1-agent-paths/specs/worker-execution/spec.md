## ADDED Requirements

### Requirement: Agent definitions declare home sign-in folders, resolved at launch
The system SHALL have each agent-CLI definition declare its home-relative read-only config folder and writable sign-in/data folders, honouring absolute XDG base variables from the parent environment when set, mounting only folders that exist and never creating them in the real home. (ADR-022; PRD DW-016; PRD DW-022)

#### Scenario: OpenCode definition declares its folders
- **WHEN** the shipped OpenCode definition is inspected
- **THEN** it declares `.config/opencode` read-only and `.local/share/opencode`, `.local/state/opencode` and `.cache/opencode` writable, and an absolute `XDG_CONFIG_HOME` replaces the config base

#### Scenario: Missing folders are skipped, never created
- **WHEN** a declared folder does not exist under the resolved home
- **THEN** it is not mounted and the start does not create it in the real home
