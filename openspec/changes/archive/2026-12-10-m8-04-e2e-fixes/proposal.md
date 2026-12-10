# Proposal: M8-04 end-to-end fixes (project registration, serve dispatch, version, UI bootstrap)

## Why

A fresh install cannot complete the documented happy path: `devweft serve`
never builds its dispatcher unless a test injects one, so no worker ever
launches; there is nowhere to register a project repository, so the
dispatcher has no repository map; the product version disagrees between
CLI (`0.1.0`), API (`0.0.0`) and MCP (`0.1.0`); a second `devweft ui`
prints an already-spent bootstrap link; `provider list`/`model list` on a
fresh install fail with no guidance; `skill list`/`plugin list` print
nothing when empty; and the TUI status bar stays "connecting" after events
arrive. GitHub #76.

## What Changes

- **Project registry (item 1, critical):** a `projects` table (migration
  after 12) with store add/list/get/remove; loopback API
  `GET/POST /v1/projects`, `DELETE /v1/projects/:id` (local admission,
  existing envelope; slug/path/git-work-tree validation via an argv-array
  git runner, never a shell; duplicates refused; removal refused while
  non-terminal tasks exist); CLI `devweft project add|list|remove` that
  prints the onboarding choices (`skip|analyse|import|manual` via
  `devweft onboard`) after add and runs none.
- **Serve dispatch (item 1):** real `devweft serve` always builds the
  dispatcher — repositories from the projects table at startup and updated
  live on add/remove; default `opencodeDefinition()` (plus
  `agentManagerDefinition()` when config `executionBackend` is
  `agent-manager`); sandbox level = strongest available L1/L0 from the
  backend's `levels()`, labelled honestly; `mcpServerPath` = absolute path
  of `src/mcp/main.ts` derived from `import.meta.url`. Test-injection
  options keep working; an explicit `dispatch: null` opts out.
- **Version unification (item 2):** `VERSION = '0.1.0'` in `src/index.ts`
  becomes the single source for CLI, API and MCP `serverInfo`;
  `packages/devweft/package.json` version set to `0.1.0`.
- **UI bootstrap (item 3):** an authenticated local-only route mints a
  fresh token per `devweft ui` call (`mintUiBootstrapToken()`); a
  spent/invalid token on `GET /ui` returns a small strict-CSP HTML page
  telling the user to run `devweft ui` again, not raw JSON. `ui-url.txt`
  is still written at startup but `devweft ui` no longer reads it.
- **Catalogue guidance (item 4):** `provider list`/`model list` keep exit
  1 on a missing catalogue but explain how to obtain one (enable
  `catalogueRefresh` + `devweft catalogue refresh`, or place a snapshot
  at the exact path the loader reads).
- **Empty lists (item 5):** `skill list` prints `(no skills)`, `plugin
  list` prints `(no plugins)` when empty (human output only).
- **TUI connected state (item 6):** the status line shows `connected`
  once the stream delivers events instead of staying `connecting`.

## Out of Scope

- `sandbox/**`, `platform/**`, `packages/web/**` (untouched).
- Recording the onboarding choice made after `project add` (the add
  command only prints the choices; `devweft onboard` owns recording).
- Wiring `projects.target_branch` into checkout base selection beyond
  storing it (tasks keep their own `baseRef`).

## Capabilities

### Modified Capabilities

- `cli`: `project` subcommand, fresh-token `ui`, empty-list messages,
  version from the single source.
- `client-api`: UI bootstrap mints fresh tokens per call; spent-token
  `GET /ui` answers HTML; version endpoint reports the package `VERSION`.
- `store`: `projects` table and accessors (new migration).
- `provider-catalogue`: missing-catalogue CLI guidance.
- `tui`: connected state once events arrive.
- `worker-execution`: real `serve` builds and runs the dispatcher.
- `project-onboarding`: `project add` offers choices and runs none.

## Impact

- Affected code: `cli/**`, `api/**`, `store/**`, `src/index.ts`,
  `mcp/index.ts` (version only), `tui/**`,
  `packages/devweft/package.json`, runbook.
- PRD: DW-003, DW-009, DW-015, DW-022, DW-024. ADR-014, ADR-017, ADR-018,
  ADR-020, ADR-021, ADR-028, ADR-038. GitHub #76.
