# setup-discovery Specification

## MODIFIED Requirements

### Requirement: Per-agent plugin detection in discovery
Each installed agent row in `DiscoveryReport` SHALL carry `plugins` entries for `tokeneconomizer` and `egm` detected locally with argv arrays only (ADR-042; DW-005); the field is omitted for agents not installed or not checked, and one failing plugin check never breaks the scan.

#### Scenario: Claude Code plugins reported with enabled and version
- **WHEN** discovery runs and `claude plugin list --json` lists `tokeneconomizer@tokeneconomizer` and `egm@egm`
- **THEN** the Claude Code row carries both entries with their `enabled` and `version` values, tokeneconomizer first

#### Scenario: Codex without JSON list support reports null, scan intact
- **WHEN** `codex plugin list --json` fails or returns non-JSON
- **THEN** the Codex row's plugin entries report `installed: null` and the rest of the report is complete

#### Scenario: OpenCode TokenEconomizer detected by its plugin file
- **WHEN** `tokeneconomizer.ts` exists in the OpenCode plugins folder
- **THEN** the OpenCode row reports TokenEconomizer `installed: true`, and EGM `installed: null` with no marker guessed

#### Scenario: One bad plugin probe never breaks the scan
- **WHEN** a plugin list command times out, exits non-zero, or returns malformed JSON
- **THEN** that agent's entries degrade to `installed: null` and every other report section is intact

#### Scenario: Plugin from an unknown marketplace is a look-alike, not counted
- **WHEN** `claude plugin list --json` (or the Codex equivalent) lists `egm@someone-else` or `tokeneconomizer@fork` and no known-marketplace entry
- **THEN** that plugin's entry reports `installed: false` with `lookAlike: true`, and it satisfies neither the catalogue install state nor the TokenEconomizer report (ADR-042 D-N3; DW-005, DW-022)
