# Worker execution delta

## ADDED Requirements

### Requirement: Real headless adapters for every supported CLI

The system SHALL launch Claude, Codex, Cursor Agent, Antigravity, OpenCode, Gemini and Grok with their own headless argv, for example `claude -p --output-format stream-json --permission-mode acceptEdits` and `codex exec --json`. Each launch SHALL carry the task's model and bind the CLI's sign-in folders at L1. Claude and Codex SHALL get the DevWeft MCP server on the command line. (ADR-044, ADR-022; PRD DW-005, DW-011)

#### Scenario: A task on Claude Code

- **WHEN** a task with agent `claude-code` and model `opus` is dispatched
- **THEN** the claude executable runs with `-p`, `--output-format stream-json`, `--model opus` and `--mcp-config` naming the DevWeft MCP server with the task id

#### Scenario: The OpenCode route never reaches another CLI

- **WHEN** a Claude task runs without its own model
- **THEN** no `--model` is passed, and the candidate's `provider/model` route is not in the argv

### Requirement: Per-task agent and model selection

A task MAY name `agentId` and `model`. Both are validated so neither can be read as a flag. When `agentId` is set, dispatch SHALL launch that agent. When it names no known definition, dispatch SHALL refuse the attempt rather than swap agents. When neither is set, the existing selection SHALL apply. (ADR-044, ADR-021; PRD DW-005, DW-008, DW-023)

#### Scenario: Unknown agent

- **WHEN** a task names agent `ghost-cli`
- **THEN** the attempt is refused with `unknown agent-CLI definition: ghost-cli` and no CLI runs

#### Scenario: A flag-shaped model is refused

- **WHEN** a task is created with model `--dangerously-skip-permissions`
- **THEN** creation fails validation and no task is stored

#### Scenario: Default unchanged

- **WHEN** a task names neither agent nor model
- **THEN** it runs on the default OpenCode free route, as before

### Requirement: Agent commands are absolute paths

The registry SHALL store discovered agent commands as absolute paths. Rows stored as `~/...` SHALL be rewritten at serve start, and a remaining leading `~` SHALL be expanded before spawn, because spawns use no shell. (ADR-044; PRD DW-005)

#### Scenario: A legacy tilde row

- **WHEN** a discovered `claude-code` row holds `~/.local/bin/claude`
- **THEN** serve start rewrites it to `<home>/.local/bin/claude`, and owner-registered custom rows are untouched
