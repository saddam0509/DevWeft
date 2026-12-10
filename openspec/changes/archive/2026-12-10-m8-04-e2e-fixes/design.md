# Design: M8-04 end-to-end fixes (GitHub #76)

Traceability: PRD DW-003, DW-009, DW-015, DW-022, DW-024; ADR-014, ADR-017,
ADR-018, ADR-020, ADR-021, ADR-028, ADR-038.

## 1. Projects store (migration 13)

New forward-only migration after 12:

```sql
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  repository_path TEXT NOT NULL,
  target_branch TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
```

Store accessors on the `Store` port (types in `src/store/types.ts`,
exported via `src/store/index.ts`): `addProject`, `listProjects`,
`getProject`, `removeProject`. `addProject` validates and throws
`StoreError` on a blank id, blank/non-absolute path, blank target branch,
or duplicate id (SQL primary key backstops it). `createdAt` comes from the
store clock (`now()`), matching other tables. Never pin the schema
version in tests — use `LATEST_SCHEMA_VERSION`.

## 2. Projects API

Routes in `src/api/api.ts` `ROUTES` (same bearer/cookie admission and
error envelope as every route):

- `GET /v1/projects` — `read` scope, new kind `project-list`, served from
  the store like task/account reads: `{ projects: [...] }`.
- `POST /v1/projects` — `local` scope, delegates to the handler
  (`kind: 'command'`) with body `{ id, repositoryPath, targetBranch? }`.
- `DELETE /v1/projects/:id` — `local` scope, delegates to the handler
  (the router's command path carries `method: 'POST'` only, so the API
  layer special-cases this one route to forward `DELETE`).

Handler (`ServeHandler.handleProjectCommand` in `src/cli/serve.ts`):

- Gates every mutation with `requireHumanPrincipal` (the established
  pattern for account/skill/plugin writes; it requires `local` scope).
- `POST`: validates the id against the checkout slug rule
  (`SLUG_RE` in `checkout/index.ts`: single segment, no `..`, `/`, `\`,
  trailing `.`); requires an absolute `repositoryPath` that exists and is
  a git work tree — checked with the existing argv-array git runner
  (`git -C <path> rev-parse --is-inside-work-tree` via `execFileSync`, no
  shell); defaults `targetBranch` to `main`; refuses duplicates with 409.
  The stored path is **canonical**: `realpathSync` resolves symlinks and
  `..` segments (M8-04 review prep), so registration never stores an
  alias that a later move of the link target could silently redirect
  dispatch to. The live repository record is a null-prototype
  (`Object.create(null)`) record — project ids are user-defined, and
  valid slugs such as `constructor`/`toString` must never resolve
  through `Object.prototype` (the dispatcher reads this map on every
  launch; on a plain record an unregistered prototype-named id would
  read back an inherited function as a bogus repository path).
  `targetBranch` is registration metadata only: stored, defaulted to
  `main`, listed and echoed back, but **not** consumed as a checkout
  default — the checkout start point is the task row's `baseRef`, else
  the repository HEAD (`checkout/index.ts`), and no dispatch path reads
  the project's `targetBranch`.
  On success it writes the store row, updates the live repository maps
  (handler + dispatcher, §4), calls `ensureProject`, and returns 201
  `{ project }`.
- `DELETE`: 404 when unknown; refuses with 409 `project-not-empty` while
  any task of the project is in a non-terminal status. Terminal statuses
  are those with no outgoing lifecycle edges: `approved-merge`,
  `rejected`, `failed` (controller `ALLOWED` map). On success it deletes
  the row, drops the live map entries and `ensureProject` state, and
  returns 200 `{ project }` (the removed row).

Errors use the standard envelope (`400 bad-request` validation, `404
not-found` unknown, `409` conflicts) exactly like other handler commands.

## 3. CLI `project`

New `src/cli/project.ts` (loopback client only, injected-client seam like
`skill.ts`/`onboard.ts`):

- `project add <id> <path> [--target-branch <b>]` — resolves `<path>` to an
  absolute path client-side, POSTs, prints the project line, then prints
  the onboarding choices verbatim: `onboard: devweft onboard --project
  <id> skip|analyse|import|manual` and runs none of them.
- `project list` — GET, one line per project (`<id>  <path>  <branch>`),
  `(no projects)` when empty; `--json` emits one object per line verbatim.
- `project remove <id>` — DELETE, prints the removed id.
- Unknown subcommands/flags are usage errors (exit 2) via the module's
  usage text; help text names `project add|list|remove`.

Wired into `src/cli/index.ts` switch + `USAGE`. The server stays
authoritative for validation (slug, path, git) — the CLI only resolves
the path and renders outcomes.

## 4. Serve: always dispatch in the real path

`runServe` currently builds the dispatcher only when
`options.dispatch` is passed (tests). New behaviour:

- `dispatch?: {...} | null` — `undefined` (real `devweft serve`) builds
  the real dispatcher; an object overrides individual fields (tests keep
  working unchanged); `null` explicitly disables dispatch (tick-only
  serve, used by tests that assert no launch).
- Repositories: at startup, from `store.listProjects()` (id → path).
  The map object is **shared by reference** between `ServeHandler` and the
  dispatcher, so handler add/remove mutations are visible to dispatch
  immediately (live update, no restart). `seedProjects` (event scan) is
  kept so task-only projects still register for scheduling.
- Definitions: defaults `[opencodeDefinition()]`, plus
  `agentManagerDefinition()` when config `executionBackend` is
  `agent-manager`; injected `definitions`/`defaultDefinitionId` win.
- Level: `createSandboxBackend().levels()` → strongest available of
  L1 then L0 (never L2, which is unavailable until a later task); the
  chosen level's honest `label` is logged at startup. Injected `level`
  wins. The sandbox backend instance is created once and passed to the
  dispatcher so `levels()` probes once.
- `mcpServerPath`: an **argv array**, derived in one place —
  `mcpLaunchCommand()` in `execution/index.ts` (§4 correction: the
  original single path string registered `packages/devweft/src/mcp/main.ts`
  bare, which is neither executable nor shebang'd, so a real agent CLI
  failed to start the MCP server; the §5 fake never exercised it).
  The array's first element is always the running executable
  (`process.execPath`): source mode `[execPath, <abs mcp/main.ts>]`;
  SEA mode `[execPath, 'mcp-stdio']` where SEA detection is
  `node:sea`'s `isSea()` and `mcp-stdio` is a hidden CLI subcommand
  (absent from help text) that runs the same `runMcpStdio` code as
  `mcp/main.ts`. Both adapters (process + agent-manager) write the
  array verbatim as the opencode.json `command`; the identity/capability
  env is unchanged (`DEVWEFT_MCP_SERVER` now carries the argv
  space-joined). Windows still refuses MCP launches (unchanged).
  `execution/mcp-launch.test.ts` proves spawnability: it spawns the
  exact command as written (no shell), sends an MCP `initialize`
  request, and asserts `serverInfo { name: 'devweft', version: '0.1.0' }`;
  the SEA branch is unit-tested with injected `isSea=true`. The §5
  source-CLI E2E remains the end-to-end proof for the source path; SEA
  packaging stays with the runbook/release slices.
- The tick loop already calls `dispatcher.dispatchLeased()` each tick;
  with the dispatcher always built, real serve now leases **and**
  launches eligible work. Test-injection of `backend`, `sandbox`,
  `checkoutProvider`, `candidates`, etc. is untouched.

One live-update subtlety: `createServeDispatcher` captures
`options.candidates` at construction, but it reads
`options.repositories[...]` on every `dispatchOne` — sharing the map
object by reference is what makes add/remove live. The handler's
knowledge index already reads its repository map lazily via closure, so
it picks up the same map.

## 5. Real-CLI E2E (item 1)

New test `packages/devweft/src/cli/project-e2e.test.ts` driving the real
CLI entry (`runCli` via `main.ts` spawn, mirroring `serve.test.ts`):

- Scratch `DEVWEFT_HOME`; scratch git repo on `main` with one commit.
- Fake `opencode` script first on `PATH`: answers `--version` with
  `opencode 2.4.4`, and for `run …` appends a line and commits it in the
  cwd (the checkout), then exits 0.
- Config: `allowedRunners: ["local/fake-runner"]` plus a reviewed overlay
  entry for `local/fake-runner` (runbook pattern, zero cost explicit) so
  the candidate is eligible under free-only.
- Spawn `devweft serve`; wait for `livedata.json`; run
  `devweft project add <id> <repo>` (assert onboarding choices printed,
  nothing ran); run `devweft task plan`; poll `task status` / events
  until `attempt-launched` appears; then assert: the task branch
  `task/<id>-<slug>` carries the fake runner's commit, and `main` in the
  scratch repo is unchanged (same HEAD).
- Skip with a reason when `git` is missing from PATH (spawnSync probe) —
  never fail spuriously. Linux-only sandbox caveat mirrors
  `serve-dispatch.test.ts` (`linuxOnly` skip).

## 6. Version unification (item 2)

- `src/index.ts`: `VERSION = '0.1.0'`.
- `packages/devweft/package.json`: `"version": "0.1.0"`.
- `src/cli/index.ts`: `version` command imports `VERSION` instead of the
  hardcoded `'0.1.0'` (both human and `--json` forms).
- `src/mcp/index.ts`: both `serverInfo.version` literals become
  `VERSION` (imported from `../index.ts`, allowed by the boundary rule
  for root files).
- API already defaults `devweftVersion` to `VERSION` — no change needed.
- `THIRD-PARTY-NOTICES.md` is regenerated only if
  `node scripts/release.ts check` (after `npm run web:build`) demands it;
  version strings are not third-party components, so it should not.

## 7. UI bootstrap (item 3)

- API: new authenticated route `POST /v1/ui/bootstrap` (`local` scope,
  kind `command`) delegated to the handler, whose `handleUiBootstrap`
  gates with `requireHumanPrincipal`, calls the `mintUiBootstrapToken`
  seam serve binds to `server.mintUiBootstrapToken()`, and returns
  `{ url }` built from the bound port. The API needs the bound port:
  `createApiServer` already knows it after `listen()`; the seam is an
  injected `uiBootstrap?: () => string` (returns the full URL) passed by
  serve. Absent seam ⇒ 501 like other unwired seams.
- `GET /ui?t=…` spent/invalid token: instead of the JSON envelope, write
  a small HTML page (`text/html`, strict CSP `default-src 'none'`,
  `noindex`) saying the link has expired and to run `devweft ui` again.
  Host/Origin refusals keep the envelope (they are admission failures,
  not token failures).
- CLI `ui` case: connects (version check, as today), POSTs
  `/v1/ui/bootstrap`, prints the fresh URL (human or `{url}` JSON). It no
  longer reads `ui-url.txt`. Decision: `ui-url.txt` is **kept** — serve
  still writes the first startup link there (useful for scripts and for
  the removal-ownership test), but it is no longer the source for
  `devweft ui`; the file can be stale after first use and the HTML page
  says so by directing users back to `devweft ui`.

## 8. Catalogue guidance (item 4)

`src/cli/catalogue.ts`: when `GET /v1/catalogue` fails with the
`catalogue_missing` envelope, both `provider list|show` and `model list`
print (stderr, exit 1 unchanged) actionable guidance after the envelope
message:

```
devweft provider: catalogue missing — no catalogue snapshot is loaded.
Enable the opt-in refresh and run: devweft catalogue refresh
  (set "catalogueRefresh": true in <config>/config.json)
or place a models.dev-shaped snapshot at: <config>/catalogue-snapshot.json
```

The snapshot path uses the real loader path
(`join(roots.config, SNAPSHOT_FILENAME)` — the same constant the loader
reads). The message keys off the envelope code/message the client
surfaces (`catalogue missing`), not HTTP status, so stubbed-client tests
stay stable. `--json` failure output is unchanged (error stays on
stderr; stdout carries no partial JSON).

## 9. Empty lists (item 5)

`skill list`: when the returned list is empty and not `--json`, print
`(no skills)`. `plugin list`: print `(no plugins)`. Registry listing
(`skill registry list`) is untouched — the task names `skill list` only.

## 10. TUI connected state (item 6)

Root cause: the interactive wiring in `cli/tui.ts` never calls
`onStatus('connected')` — `follow` reports `connecting`, delivers events
via `onEvents`, and on completion reports `unreachable`/`connecting` —
and the pure model is no better: `appendEvents` updates lines/total/
lastEventId but never moves `connection` off `connecting`, so any
consumer driving the model directly shows `connecting` forever. Fix in
both places: (a) `cli/tui.ts` calls `handlers.onStatus('connected')`
when the first event arrives (and on every event thereafter — idempotent
through `setConnection`); (b) `src/tui/model.ts` `appendEvents` sets
`connection: 'connected'` when the current state is `connecting` (any
delivered event proves the stream is live), leaving explicit
`reconnecting`/`unreachable` states to `setConnection`. `statusLine`
already renders `state.connection` verbatim, so no renderer change.

## Security notes

- No shell anywhere: git checks use `execFileSync` argv arrays (existing
  checkout runner pattern); the fake runner in tests is a script file,
  spawned by the execution adapter exactly like a real CLI.
- Project mutations are `local`-scope + human-principal gated; reads are
  `read` scope; no credentials are read, stored, or echoed (the projects
  table holds id/path/branch/timestamp only).
- The UI bootstrap route mints single-use tokens through the existing
  hardened path; the expired-link page carries no token and no script.
- Tests make no network calls beyond loopback on ephemeral ports, read
  no credentials, and skip (with reason) when `git` is missing.

## Architect review (2026-12-10)

Reviewed the diff, with the epoch-2 backup's independent evidence (/tmp/devweft-m8-04-independent.md: real source-CLI E2E pass, 1517 pass). Projects are registered by canonical real path after an argv-array git work-tree check; mutations need a human principal with `local`; removal is refused while non-terminal tasks exist; the repository map is own-key safe. `devweft serve` now always builds the dispatcher. Review found that the written MCP command executed `mcp/main.ts` directly (not executable, no shebang), so a real opencode could not start the server and the SEA path did not exist. Corrected: one `mcpLaunchCommand()` builds `[process.execPath, main.ts]` from source or `[process.execPath, 'mcp-stdio']` in SEA, with a hidden `mcp-stdio` subcommand; a test spawns the exact written command and gets a well-formed `initialize` (devweft 0.1.0), and the command refuses to run without a task identity. Merged docs/foundation. Reran: lint clean; `tsc` 0; `npm run check` (CI=true) 1553 pass / 0 fail / 16 skipped; release check ok; `openspec validate --strict` valid.
