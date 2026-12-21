## Why

A user who installs DevWeft can register a provider or a custom agent only in the web UI or by hand-written `POST` calls. The CLI could list, enable and disable them, but not add or remove them. A terminal-only user (DW-003) could not connect a provider.

## What Changes

- `devweft providers add <id> [--kind] [--name] [--base-url] [--key] [--model]...` calls `POST /v1/providers`; `providers remove <id>` calls `DELETE /v1/providers/:id`.
- `devweft agents add <id> [--name] [--sandbox L0|L1|L2] -- <absolute-command> [args]` calls `POST /v1/agents` (kind `custom-cli`); `agents remove <id>` calls `DELETE /v1/agents/:id`.
- The empty-list hints and the usage text name the new subcommands.

No new route, no new dependency. The controller still owns every check (human principal, local scope, absolute path, sandbox level); the CLI only builds the request.

## Traceability

- PRD: DW-003, DW-005, DW-006
- ADR: ADR-020 (TUI and CLI), ADR-021 (provider catalogue and accounts), ADR-018 (IPC protocol)
- Issue: none yet
- Scenarios: see `specs/cli/spec.md`

## Impact

- Affected specs: `cli`
- Affected code: `packages/devweft/src/cli/providers.ts`, `agents.ts`, `index.ts` and their tests.
