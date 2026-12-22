## Context

A limit pause is account state joined to candidates by provider. A runner with no account for its
provider carries no account reason, so every paused route in a test needs its own account.

## Goals / Non-Goals

**Goals:** prove F04 and F09 from controller events and CLI `--json`.

**Non-Goals:** reset-time resumption (F05), a real agent CLI, product changes.

## Decisions

- F04 pauses the accounts of both default architect tiers (anthropic, openai); the worker route has its own account.
- F09 includes a reachable priced `api-key` runner, so zero launches also shows no paid fallback, then
  shortens the pause as a positive control.
- The stand-in reports `task_complete` through `$DEVWEFT_MCP_SERVER`; a silent exit is a failed attempt.

## Risks / Trade-offs

A passing result covers the stand-in route only.
