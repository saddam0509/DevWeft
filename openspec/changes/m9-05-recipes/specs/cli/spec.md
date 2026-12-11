## ADDED Requirements

### Requirement: Overlay and recipe subcommands run through the loopback API
The CLI SHALL provide `overlay add <provider/model> --access <a> --cost-input <n> --cost-output <n> --context <n> [--tools] --evidence <text> [--yes]` and `recipe list|show <id>|plan <id>|apply <id> [--confirm-overlay]|import <file>|export --out <file>` through the loopback client only, never by opening the store. (DW-003, DW-024; ADR-020 as amended by ADR-038; ADR-041 decisions 3–4)

#### Scenario: Overlay add asks before it writes
- **WHEN** a user runs `overlay add` without `--yes` and declines the `I reviewed this evidence (y/N)` prompt
- **THEN** the command refuses, dials nothing, and exits `2`

#### Scenario: Recipe apply plans then applies with the returned plan id
- **WHEN** a user runs `recipe apply <id>`
- **THEN** the plan is shown, apply carries the returned `planId`, and overlay entries are written only with `--confirm-overlay`

#### Scenario: Human-readable plan prints one line per change (Correction 1)
- **WHEN** a user runs `recipe plan <id>` or `recipe apply <id>` without `--json`
- **THEN** each config change, each changed role and each overlay entry prints on its own line (overlay lines name the access, cost and `--confirm-overlay`), hints are printed, and `--json` keeps the full plan structure

#### Scenario: Overlay and recipe commands with no controller are unreachable
- **WHEN** a user runs any `overlay` or `recipe` command with no controller running
- **THEN** the command exits `4` with the standard unreachable message and opens no store
