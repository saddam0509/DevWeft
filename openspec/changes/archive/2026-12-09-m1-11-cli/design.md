# Design: devweft CLI (M1-11)

## Context and consumers

Consumers of other ports, through their `index.ts` only: `platform` (roots, doctor report, registries), `config` (load/explain + the two validate-before-write writers), `log` (logger/redactor), `store` (serve-time reads/writes behind the controller), `sandbox` (level detection for doctor), `models` (the configured candidate read at serve startup), `controller` (task operations behind the API command handler and the `serve` tick), `api` (server factory, token file, admission). `checkout` is used through its provider only if `task checkout` needs mount paths; the command delegates to the controller API like every other task command (design decision D4), so the checkout module itself is not invoked by the CLI in M1-11.

Surface per `[ADR-020](docs/decisions/)` as amended by ADR-038: plain-Node subcommands, line streaming, stable `--json`, documented exit codes, resumable `logs -f`. No Ink TUI (ADR-020 original text mentioned Ink; ADR-038 supersedes it — recorded here as the conflict the lead architect settles, following the task body's direction).

## Decisions

### D1. Entry and command surface

- `packages/devweft/src/main.ts` is the executable entry (`node packages/devweft/src/main.ts …`; shebang for the `bin` entry). It calls `runCli(argv, io)` from the `cli` module and sets `process.exitCode`. The `cli` module never imports `main.ts`.
- Subcommands: `serve`, `status`, `tasks`, `task plan|list|status|review|resume|checkout|approve-merge`, `logs [-f] [--task <id>] [--events]`, `doctor [--bundle]`, `config get|set|unset|explain [--project]`, `approve <gate-id>`, `ui`, `version`, `help`, `--help`, `--version`.
- Every subcommand accepts `--json`; `--home <dir>` is a global flag parsed before dispatch and passed to `Platform.paths({ home })` (one invocation only — nothing persists it). `--host`/`--port` override client discovery.
- Unknown flag, missing argument or unknown subcommand: usage to stderr, exit `2` (living `cli` spec). `--help` for every subcommand lists its options and the exit-code table.

### D2. Client discovery, token, version check (ADR-018)

- `serve` writes `<data>/livedata.json` = `{ port, pid }` (0600, rewritten on listen). Clients read it; absence ⇒ controller unreachable (exit `4`, message naming the expected endpoint `devweft serve` / the live-data path). Discovery is **paired**: the file is owned by the instance whose pid it names — on shutdown `serve` removes its own `livedata.json`/`ui-url.txt` (pid-guarded, so a newer instance's files survive a fast restart), and a client never treats a stale file as a live endpoint. `--port`/`--host` override discovery for tests and SSH forwarding, subject to the loopback gate below.
- **Loopback gate (literal).** The only endpoint the client will ever dial is `127.0.0.1` itself (ADR-018; the client-api delta "on `127.0.0.1` only"). Any other `--host` value — a LAN address, `0.0.0.0`, `::1`, or a name such as `localhost` — is refused client-side **before discovery, before the token file is read, and before any dial** (exit `3`, not admitted). The gate is re-checked on every SSE reconnect round, and enforced again at both dial sites (`http.request`, SSE `http.get`) as the last line of defence, so credentials can never leave the loopback interface.
- The bearer token is read from `<config>/api-token` by the client and sent `Authorization: Bearer …`. The client never creates the token file; a missing/unreadable token file ⇒ not admitted (exit `3`) with the refusal reason.
- On connect the client calls `GET /v1/version` first and compares the major of `api` against the CLI's expected contract version (`1`). Mismatch ⇒ print both versions to stderr, exit `1`, and send no further request (deferred M1-07 scenario). A refused version request (401/403/421) maps by status: admission ⇒ `3`, envelope failure ⇒ `1`.
- HTTP errors map: admission codes/`401|403|421` ⇒ exit `3` (no mutation attempted beyond the refused request); connection refused/timeout ⇒ exit `4`; any other envelope ⇒ exit `1` with the envelope message on stderr (and, with `--json`, nothing on stdout).

### D3. `serve` wiring

- Resolve roots via `Platform.paths({ home: --home })`, `ensureRoots`, then:
  - store: `openStore(<data>/devweft.db)`;
  - logger: `createLogger({ filePath: <logs>/controller.jsonl, tasksRoot: <logs>/tasks })`, its redactor shared with the API server (bearer token registered as a secret by `createApiServer`);
  - config: loaded from `<config>/config.json` (+ `.devweft/config.json` when `cwd` is a repository); `spendPolicy` maps to models `SpendPolicy` (`free-only`, or `budget` with an empty unknown-approval set — the widening approvals are a store/UI concern, M5), `trainingConsent` defaults `false` (no project setup prompt in M1-11 — deferred M1-08 consent scenario is read-from-config only; see Open questions);
  - candidates (fail-closed): the configured candidate is read from config (`allowedRunners` are `provider/model` keys; a candidate entry is built only from config-declared runners — in M1 there is no catalogue, so the list is empty unless config names runners, in which case entries are local-free shapes). Fail-closed: anything the config does not declare, and any malformed key without a `provider/model` shape, yields **no candidate** — the scheduler simply has nobody to lease to. This satisfies the M1-08 deferral ("reading the configured candidate") mechanically: `serve` reads candidates from the resolved config, never invents them, and never widens an undeclared runner into eligibility.
  - projects: one `ProjectSettings` per project discovered in the store (`listTasks` is project-scoped; project ids come from config `preset`/the store's tasks — serve seeds the set from config and from any task rows it can enumerate via events). In M1-11 the simplest honest set: projects named by `task plan --project` calls arrive through the command handler's `createTask`, which registers the project with the controller's in-memory map via a serve-local adapter (the controller's `projects` option is constructor-time, so the handler keeps its own `Map` and recreates the controller tick closure over it — no, simpler: the controller is created once with the projects known at startup (config-declared + any project ids found by scanning stored events), and `task plan` for a new project records it in the serve-local registry used by subsequent ticks through a fresh `createController` over the same store. Implementation detail settled here: serve builds the controller from a mutable `ProjectSettings[]` snapshot function; `tick()` closes over the snapshot taken at creation, and serve recreates the controller whenever `task plan` registers a new project. The store is the source of truth; recreation loses only the in-memory `taskCtx` (role/minContext), which defaults deterministically.)
  - API: `createApiServer({ store, tokenFile: <config>/api-token, redactor, handlers })` bound to `127.0.0.1` (port from `serve --port`, default `0` ephemeral — discovery is via `livedata.json`; a fixed default port would collide across test runs and is not in any spec).
  - Tick: `setInterval(tickMs)` default 1000 ms, `unref()`'d, error-isolated (a throwing tick logs and continues). SIGINT/SIGTERM: clear interval, close server, remove this instance's discovery files, close store, exit `0`. Startup failures (store open, bind) exit `1` with the message on stderr.
- `handlers.handleCommand` routes (path shapes come from the api module's route table):
  - `POST /v1/tasks` (`local` scope): body `{ projectId, id, title?, objective?, acceptanceCriteria?, dependencies?, branch?, baseRef?, … }` ⇒ `controller.createTask` (201 + `{ task }`); validation errors ⇒ 400 envelope.
  - `POST /v1/tasks/:id/commands` (`local`): body `{ command: 'review'|'resume'|'checkout'|'integrate', verdict?, reviewer?, notes? }` ⇒ controller calls; illegal transitions ⇒ 409 envelope; human-approval-required ⇒ 403 `human-approval-required`.
  - `POST /v1/tasks/:id/approve-merge` (`approve` scope): **disabled in M1** (architect decision 2026-12-09). DevWeft has no trustworthy way to authenticate a human in M1 — every local client shares the bearer token, so a `{human:true}` body flag proves nothing — and ADR-028 already makes protected-branch merges the owner's job with git. The handler therefore never reads `body.human`, never calls `controller.approveMerge(..., true)`, appends a `transition-refused` event with reason `protected-approval-unavailable`, and returns 501 `protected-approval-unavailable` ("Protected-branch merges are approved and performed by the owner with git (ADR-028); human-bound approval is not available yet."). Human-bound authorization is a later ward.
  - `POST /v1/approvals/:gateId` is **not** an api route (route table is fixed); `devweft approve <gate-id>` therefore delegates through `POST /v1/tasks/:gateId/approve-merge` semantics only when the gate id is a task id — see D5.

### D4. Task commands

- `task plan --project <id> [--id <id>] [--title …] [--objective …] [--acceptance …] [--depends-on <id>,…] [--branch …] [--base-ref …]` ⇒ `POST /v1/tasks`; prints the created task (or `{id,status,branch,projectId}` with `--json`).
- `task list --project <id>` ⇒ `GET /v1/tasks?project=…`; prints id/status/branch/attempt per task (living scenario); `--json` emits each task object on its own line (API fields verbatim).
- `task status <id>` ⇒ `GET /v1/tasks/:id`; prints status/lease token/expiry/attempt.
- `task review <id> --verdict pass|fail [--notes …]` ⇒ `POST …/commands {command:'review'}`.
- `task resume <id>` ⇒ `POST …/commands {command:'resume'}` = checkpointed/blocked/retryable → ready through the controller (the scheduler re-leases on the next tick; the command itself only requests the transition the controller declares).
- `task checkout <id>` ⇒ `POST …/commands {command:'checkout'}`: responds with the task's branch and the deterministic checkout path `<data>/checkouts/<project>/<task>`; the clone itself is created by the controller wiring (M1-12/M1-13), and the living-scenario fields are rendered as data. (In M1-11 the handler returns `{ taskId, checkoutPath, branch }` without running git — no checkout module call from the CLI; recorded as the deferred mechanical step.)
- `task approve-merge <id>` ⇒ shows the item (task id, branch, status) and sends `POST …/approve-merge {}`; the server refuses (501, see above) and the CLI prints the envelope message and exits `3` with no state change. No `{human:true}` flag and no `--yes` path implies human proof anymore (`--yes` is still accepted for shell compatibility). In M1 the owner performs protected merges with git (ADR-028).
- Top-level `tasks` is an alias surface for `task list` (requires `--project`); `status` (top-level) ⇒ `GET /v1/version` + task counts by status for `--project` when given, else capability states from the version response. `--json status` is exactly one object `{ api, devweft, tasks?: {total, byStatus} }` with no prose.

### D5. Approval scope gate (EXECUTION scenario 8)

- `devweft approve <gate-id>`: resolves the gate as a task id, shows the item (id, branch, status, plus a summary line built from branch + status + attempt — **not real diff evidence**; no diff is fetched or rendered in M1-11, so "shows the exact item" from the living scenario is only partially met), then sends `POST /v1/tasks/<gate-id>/approve-merge {}`. There is no `{human:true}` flag and no confirmation/`--yes` path that implies human proof (architect decision 2026-12-09): the server refuses every protected-merge approval in M1 (501 `protected-approval-unavailable`), the CLI prints the envelope message and exits `3` with no state change. Human-bound authorization is a later ward.
- If the controller refuses for scope (`403 insufficient-scope` / admission codes) the CLI likewise prints the envelope message, exits `3`, and performs no state change.
- The `approve` route's scope is `approve`; the CLI bearer principal (`local`) covers it, so the refusal path is exercised by scope-less principals (tests inject a store-backed server whose admit refuses — covered by the api-level scope tests and by CLI tests against a token mismatch ⇒ exit `3`).

### D6. `doctor` rendering (M1-03a/M1-05 deferred)

- Runs `Platform.doctor({ home, extraPaths: [cwd repository path when inside one] })` with no server contact; prints resolved paths verbatim, warnings, checks (id/status/detail), outbound destinations. Unsupported ⇒ prints the refusal, exit `1`. A `fail` check ⇒ exit `1`; `warn` does not fail the command (documented in `--help`).
- Registers (in `serve` and in `doctor` alike) a `sandbox-levels` check backed by `createSandboxBackend().levels()` — but `levels()` is async and the doctor registry is synchronous (M1-03a D5). The check therefore runs the synchronous probe shape: `levels()` is awaited by the CLI before calling `doctor()`, and the result is rendered after the platform report (not inside `report.checks`). The deferred M1-05 scenario ("doctor levels") is satisfied by the rendered section naming each level, its availability and reason, L0 labelled `L0 (reduced isolation)` when L1 is unavailable. Rendering order: paths, warnings, platform checks, sandbox levels, outbound destinations, logging failures.
- Logging failures: the controller logger's `takeFailureReport()` is consumed once by `doctor` inside `serve`-less mode? No — `doctor` without a server cannot read another process's in-memory counter. The honest M1 behaviour: `doctor` renders the failure report only when run as `serve`'s background? Simplest truthful choice: `doctor` (offline) does not invent a failure count; the scenario is covered at module level (M1-03c) and the CLI renders it when the logger is in-process (serve shutdown). Recorded in the delta as deferred-to-serve.
- `--bundle`: lists the files that would be included (config paths, log files present under `<logs>`, store path — contents listed, never the token) to stdout first, then writes `<cache>/support-bundle/` … a single local file `<logs>/support-bundle.jsonl`? The living scenario says "support archive"; M1 writes a redacted tar-free bundle directory `<data>/support-bundle/` containing redacted copies (via the log redactor + token registered), and prints the listing before writing. No upload ever. Without `--bundle` nothing is written (test asserts the tree is unchanged).

### D7. `logs` reading and following (M1-03c deferred)

- Two surfaces, by flag: (a) **events** — plain `logs -f` and its retained alias `logs --events` stream stored then live controller events over SSE (the living `cli` spec's "Line streaming and `logs -f` full history"); (b) **files** — plain `logs` (no `-f`) is the one-shot controller file read, and `--task <id>` (with or without `-f`) reads/follows that task's local attempt files (the logging spec's surface). Logs are never sent off the machine: the events surface speaks only to the loopback controller, whose events are already redacted upstream.
- File reads: `logs` prints each stored JSON-lines record as its `msg`/`text` line (human) or verbatim JSON line (`--json`), from `<logs>/controller.jsonl`.
- `--task <id>`: only that task's worker attempt files (`<logs>/tasks/<id>/<attempt>.log`, numeric order); none ⇒ clear error on stderr naming the task, exit `1`. `--task <id> -f` follows those files: after history, poll every 100 ms from the byte offset; appended bytes are split on `\n`, complete lines printed, partial tail carried. Ctrl-C (SIGINT) ends cleanly exit `0`. A file vanishing mid-follow is a reported interruption (stderr, exit `1`).
- `logs -f` / `logs --events` (the SSE surface the living `cli` spec describes): connects to `GET /v1/events` with the token, sends `Last-Event-ID: <persisted-in-process last id>` (starting `0`), prints each event's payload line (`kind` + sanitised payload summary; `--json` prints the event object verbatim). The first connection replays every stored event in id order, then follows live ones. On drop (including controller restart on a new ephemeral port — the endpoint is re-discovered from `livedata.json` each round, under the D2 loopback gate) it reconnects with the last received id (bounded retries over a 15 s window); exhaustion ⇒ stderr report + non-zero exit. This is the path the resume/restart and interruption scenarios test against a real server.
- Default `logs` (no `-f`, no `--events`) is a one-shot history print (M1-03c scenario "Logs without flags prints the controller log").

### D8. `config` commands (M1-03b deferred)

- Files: user `<config>/config.json`; project `.devweft/config.json` resolved from `cwd` upward to the repository root (nearest ancestor containing `.devweft/config.json`, else `cwd/.devweft/config.json` for writes with `--project`).
- `get <key>` ⇒ prints the effective value (JSON when `--json` or when the value is an array; plain scalar otherwise). Unknown key ⇒ error naming file/key, exit `1`.
- `set <key> <value…> [--project]`: value parsed per the schema kind — `string-array` from comma-separated values, `number` via `Number` (NaN ⇒ refusal), `boolean` from `true|false`, `string-enum` verbatim; then `setConfigValue` (the only writer). Rejection ⇒ stderr names file + key path, target file byte-identical (config module guarantee), exit `1`.
- `unset <key> [--project]` ⇒ `unsetConfigValue`; `get` then falls back per precedence.
- `explain <key>|--all` ⇒ prints `value`, `source` (`default|user|project|flag`) and, when present, the ignored-widening report (key, hash, approved flag). `--all` prints every key.
- One-invocation flags: `config get --flag <key>=<value>` is **not** a surface in M1-11 (the living scenario is module-level; CLI flag injection is deferred — recorded).

### D9. Rendering rules (non-TTY, untrusted output, `--json`)

- Human output is plain lines always (no ANSI ever, TTY or not — the CLI has no colours to degrade from; non-TTY scenario satisfied by construction and tested by piping).
- Sanitiser: strip C0/C1 control characters except `\t` and `\n`, strip OSC/CSI sequences, replace other controls with `·`. Applied to every line of task/log/evidence/error text originating from a server or a log file before printing (human mode). `--json` mode prints API fields verbatim (JSON encoding already makes control characters inert in a JSON parser; the stored event payload is printed as parsed JSON, not as terminal instructions).
- `--json`: exactly one JSON object per line on stdout; errors go to stderr (envelope message), stdout carries no partial JSON (living scenarios). Streaming commands (`logs -f --json`, `--events --json`) emit one object per line as lines arrive.
- Flood: `logs -f` consumes in order and never buffers unboundedly (line-buffered tail; a 10,000-line flood test asserts completion and Ctrl-C interruptibility).

### D10. `ui`

- `devweft ui` (admitted, server running): calls the version check, then prints `http://127.0.0.1:<port>/ui?t=<one-time>` — but minting requires an in-process handle. The api port exposes `mintUiBootstrapToken()` only on the server object, not over HTTP. In M1-11 the CLI therefore prints the loopback root URL `http://127.0.0.1:<port>/` and notes the one-time URL is minted by `serve` at startup into `<data>/ui-url.txt` (0600). `serve` mints one token at startup and writes that file; `ui` reads and prints it, exiting `0` (handover). The living scenario ("controller serves the same-origin web UI and the command exits `0` after handover") is satisfied for M1's absent static assets (api serves 404 at `/` — M5 owns assets; recorded).

## Platform differences (ADR-023)

- Paths/permissions/token-file modes are delegated to platform/api modules (0700/0600 POSIX; Windows ACLs deferred there — unchanged).
- `doctor` on unsupported platforms refuses via the platform gate on every OS; sandbox levels on non-Linux render `unavailable` with the backend's reason (never silent).
- Signals (SIGINT/SIGTERM) and TTY detection behave the same on Linux/macOS/Windows Node 24 for these commands; prompts degrade to `--yes`-required when non-TTY.

## Deferred / recorded (not silently assumed)

- Restart reconciliation of live leases is M1-12 — `serve` only ticks; it does not reconcile on startup beyond what `tick()` already judges from store rows (M1-04b/M1-06).
- Starting real workers (sandbox runs of agent CLIs) is M1-10 wiring in M1-12/M1-13; `serve` leases via the scheduler but starts no worker process.
- `task checkout` clone creation is the controller/checkout wiring (M1-12/M1-13); the CLI renders the deterministic path/branch as data.
- Widening approvals persisted in the store and per-project consent setup prompts are store/UI tasks; `serve` reads config values only.
- `doctor`'s logging-failure line is module-covered (M1-03c); the offline CLI cannot read another process's counter (D6).

## Open questions settled

From the deferred designs:

- M1-03a doctor rendering/`--home` → D1/D2/D6: `doctor` renders the report verbatim; `--home` parsed globally, one invocation only, wins over `DEVWEFT_HOME` (platform precedence).
- M1-03b config commands → D8: get/set/unset/explain through `setConfigValue`/`unsetConfigValue`; `--project` targets `.devweft/config.json`; validate-before-write failure leaves the file unchanged.
- M1-03c logs command → D7: local files for history/follow; SSE `--events` for id-resumed live tail; missing task log is a clear error.
- M1-05 doctor levels → D6: sandbox levels rendered after the platform report with reasons; L0 reduced-isolation label honoured.
- M1-08 configured candidate → D3: `serve` reads candidates from resolved config only; no catalogue, no network.
- M1-07 client version refusal → D2: version check before any other request; mismatch exits `1` reporting both versions.

Archived presentation-surfaces open questions (from its design) are settled by the living `cli` spec itself (exit codes, `--json`, `logs -f` full history, approval gate, non-TTY, sanitising, version check) — all implemented here as written.

Remaining open (recorded, not blocking M1-11): the exact `POST` body shapes for `task commands` are CLI-internal (controller via handler) — no wire spec changes; `ui` static assets are M5.
