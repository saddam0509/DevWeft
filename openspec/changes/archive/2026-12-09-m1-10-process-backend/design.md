# Design: process ExecutionBackend and MCP task tools (M1-10)

## Context

ADR-038 §2: the default `process` adapter starts an agent CLI's headless mode through
`SandboxBackend`; the controller sees only `start`, `stop` and `output`/`exit` events.
The integrated modules consumed here (through their `index.ts` only) are: `sandbox`
(`SandboxBackend.run(spec, level)`, `levels()`), `checkout` (`Checkout` mounts),
`controller` (fenced `markRunning`/`checkpoint`/`completeTask`), `models`
(`Candidate` shape, `eligible()`), `store` (`Lease`, `StaleTokenError`), `log`
(`Logger`), `config` and `platform` (`Platform.registerDoctorCheck`).

Settled open questions (from `2026-12-09-integration-first-alignment/design.md`
questions 1 and 2, and `2026-12-09-worker-execution-sandbox/design.md`):

1. **`opencode run` flags (Q1).** The installed CLI is `opencode v2.4.4`. `opencode run
   --help` documents `--format choice` (`default`|`json`), `--model`, `--title`,
   `--continue`, `--session`, `--fork`, `--worktree`, `--agent`, `--file`,
   `--archived`, `--thinking`, `--auto`. The adapter uses exactly:
   `opencode run --format json --model <provider/model> --title <taskId> <prompt>`.
   `--format json` gives non-interactive machine output and a clean exit code on
   completion; `--worktree` is never passed (DevWeft owns checkouts, ADR-038 §2) and
   `--auto` is never passed (permission auto-approval is out of scope and dangerous).
   Verified against `--help` output on 2026-12-09; the real-CLI smoke test behind
   `DEVWEFT_REAL_OPENCODE=1` is skipped by default and never calls a model in tests.
2. **MCP server configuration (Q2).** A per-checkout `opencode.json` (never the global
   OpenCode config). Verified with the installed CLI's `opencode debug config` in a
   temp directory: a project `opencode.json` containing
   `{"mcp":{"devweft":{"type":"local","command":[...],"environment":{...}}}}` is loaded
   and normalized to `mcp.servers.devweft` with `type`, `command`, `environment`,
   `disabled`. The adapter writes exactly that shape into the task checkout before
   start, registering the DevWeft MCP server (process, absolute path) with the
   attempt's task id, owner and fencing token in its environment. The global config
   (`~/.config/opencode/`) is never modified. Note: `opencode mcp list` printed
   "No MCP servers configured" in the probe directory (it probes connection state
   differently and `/bin/true` answers no MCP handshake), but `debug config` proved
   the documented shape is read and merged as project config.
3. **`worker-execution-sandbox` Q6 (executor identity for `sandbox-unavailable`).**
   The process adapter reports the unavailable level/reason in the exit; the
   controller applies `leased→ready` through its transition chokepoint and records
   the event (living spec). The CLI surface that "offers L0" is M1-11, not this task.
4. **`worker-execution-sandbox` Q2/Q5 (limit values, egress).** Not decided here:
   limits are caller-supplied `SandboxSpec.limits` values; network follows the
   sandbox spec level semantics. No new config keys (config schema is M1-03b and
   out of scope).

## Decisions

### D1. Port shape (`execution/index.ts`)

`ExecutionBackend` carries `start(input)`, `stop(handle, reason)`,
`versionCheck(definition)` and `definitions()`. `start` input is
`{ task, lease, candidate, checkout, skills, level, prompt?, definition?, mcp?: {serverPath} }`
mirroring the living spec's shared contract. The handle emits `output(stream, line)`
(logged, redacted), `exit`, and a `taskComplete`/`checkpoints` summary recorded by
the MCP server (see D5). `handle.exit` resolves exactly once with
`{ code, signal, reason, detail?, level, stopReason? }` where `reason` is one of
`completed|crashed|killed|limit|sandbox-unavailable`.

### D2. Start sequence and the lease gate

1. Validate `candidate` with `eligible()` against a worker context built from the
   task (`role: 'worker'`, `minContext` from the task or 0) — ineligible → throw
   `StartRefusedError`, no process starts. (The scheduler re-checks at lease;
   the backend refuses to run an ineligible candidate regardless of caller.)
2. Resolve the agent-CLI definition (default: OpenCode 2.4.x) and probe its
   version (spawned through `SandboxBackend` at L0 — the only process-launch
   path, see D6). Out of tested range → throw `StartRefusedError` carrying the
   found version; no worker starts and no task state has changed yet.
3. `controller.markRunning(taskId, lease.owner, lease.token)` — the fenced CAS
   proves the lease is current; a stale token throws `StaleTokenError` before any
   worker process or `opencode.json` write.
4. Write the per-checkout `opencode.json` (D7) when an MCP server path is supplied.
5. Build the environment (D3) and the sandbox spec (D4); `sandbox.run(spec, level)`.
6. Stream `stdout`/`stderr` line-wise: redact, log per attempt, emit `output`.
   Exit mapping (D5) resolves `handle.exit`.

### D3. Environment construction

Built from scratch, never inheriting `process.env`:
- Allowlist copied from the parent environment when present: `PATH`, `LANG`,
  `LC_ALL`, `TERM`, `TZ`, `HOME` is **not** copied (the sandbox hides it).
- Selected-account variables: `accountEnv` supplied at factory/`start` time for the
  candidate's account id only. Account variables are keyed by account id in the
  caller's map; only the selected candidate's entry is merged — another account's
  keys are never present, and a later task under a different account never carries
  the earlier account's variables (nothing is retained between starts).
- MCP identity (task id, owner, fencing token, checkout path, controller DB path,
  MCP server entry) is added as `DEVWEFT_*` variables for the MCP subprocess.
- Only variables the account definition marks secret (`secretEnv`) are
  registered with the shared redactor before the first output line can be
  emitted; ordinary account variables are never registered. A marked secret
  shorter than 8 characters is skipped at the call site (registering it would
  redact common substrings in every line).

### D4. Sandbox spec

`command`/`args` from the definition's argument builder; `cwd` = checkout path;
`writablePaths`/`readOnlyPaths` from the checkout module; `network` per level
(default on); `env` from D3; `limits` passed through from the start input when
supplied. L1 confinement (read-only root, hidden home, die-with-parent) comes from
the sandbox module; L0 is labelled `reduced isolation` by the sandbox.

### D5. Exit-reason mapping and the MCP side-effect split

The adapter emits exactly one reason; the controller applies the matching
task-lifecycle transition (living spec table). Mapping implemented here:

| Trigger | Reason |
|---|---|
| Sandbox handle `sandbox-unavailable` (no process) | `sandbox-unavailable` (detail carries level + reason) |
| `stop(handle, reason)` called | `killed` with that stop reason |
| Sandbox exit reason `limit` | `limit` |
| Process exits 0 after an accepted `task_complete` | `completed` |
| Process exits 0 after an accepted `checkpoint(stopWork)` and no completion | `completed` |
| Process exits non-zero / signal / spawn error | `crashed` |
| Process exits 0 without any MCP terminal call | `completed` (clean exit; no task transition is driven by the adapter) |

The MCP server applies state changes through the controller's fenced calls at call
time (`task_complete` → `running→awaiting-review`; `checkpoint` → saved row, or
`running→checkpointed` when `stopWork`); the adapter itself never writes task state
on exit. The adapter records `handle.taskComplete`/`handle.checkpoints` for
observability. Stop reasons: `lease-expired`, `operator-stop`, `limit-pause`,
`controller-shutdown`.

### D6. Processes only through `SandboxBackend`

The version probe and the worker both spawn through `SandboxBackend.run` (L0).
No other module spawns processes; there is no direct `node:child_process` spawn in
`execution/` or `mcp/`. This keeps the `worker-sandbox` "all processes through
SandboxBackend" requirement true by construction (the boundary check does not flag
`child_process` imports, so the design states the constraint and the tests exercise
the probe through the backend).

### D7. Per-checkout `opencode.json` and the MCP subprocess

Written into `checkout.path/opencode.json` before start:
`{"mcp":{"devweft":{"type":"local","command":[<mcpServerPath>],"enabled":true,"environment":{...}}}}`
(`enabled` is accepted and normalized to `disabled:false` by the installed CLI;
`command` is an absolute path). The environment carries `DEVWEFT_TASK_ID`,
`DEVWEFT_OWNER`, `DEVWEFT_FENCING_TOKEN`, `DEVWEFT_CHECKOUT_PATH`,
`DEVWEFT_CONTROLLER_DB`. The MCP server opens the controller's store itself
(read/write via `node:sqlite`, WAL, 5 s busy timeout) and applies fenced calls.
This is the intended M1 wiring: the controller process and the MCP subprocess
share the durable store, so fencing is enforced by the same guard either way.

### D8. MCP protocol (hand-written, stdio JSON-RPC)

Newline-delimited JSON-RPC 2.0 over stdio. Methods: `initialize`, `notifications/*`
(ignored), `ping`, `tools/list`, `tools/call`. `tools/list` advertises
`task_complete` and `checkpoint` with JSON schemas; `tools/call` dispatches on
`params.name` with `params.arguments`. Tool results follow MCP:
`{content:[{type:"text",text:...}], isError}`. Protocol errors (unknown tool,
missing params) return JSON-RPC errors `-32601`/`-32602`. Fencing refusal surfaces
as a tool error (`isError: true`, text naming the stale token) with no state change.
CLI: `devweft-mcp` entrypoint reading identity from the environment; `--self-test`
mode prints the tools list without touching the store (no model, no network).

### D9. Log wiring

Each `output` line is written through the shared `Logger` (`writeWorkerLine`) to
`<logs>/tasks/<task>/<attempt>.log` with its stream recorded, and the redacted line
is emitted on the handle. Log failures are best-effort: the logger never throws
into the stream path (its `noteFailure` path), and the `doctor` check reports a
pending failure report. The adapter registers a `version` doctor check:
`ok` when the definition's CLI is in range, `fail` with the found version otherwise.

### D10. Tests-first with a fake CLI

A small Node script in a temp folder stands in for the agent CLI (emits lines,
prints a secret, spawns a grandchild, exits with a chosen code, answers `--version`).
The version probe parses `opencode v2.4.4`-shaped output; the range check is
`>=2.4.0 <2.5.0`. The real-OpenCode smoke test is gated on `DEVWEFT_REAL_OPENCODE=1`
and skipped by default. No network calls in tests.

## Risks / Trade-offs

- **MCP subprocess opens the store itself.** Two processes on one WAL database rely
  on SQLite locking (5 s timeout); fenced writes are short. Alternative (loopback
  HTTP to the controller) needs a listening server and a port lifecycle — deferred
  until the CLI wiring (M1-11) chooses the serving shape.
- **`opencode run` JSON event stream.** With `--format json` the CLI emits JSON
  events per line; the adapter logs lines verbatim (redacted) rather than parsing
  event kinds, so unknown event shapes never break capture.
- **`HOME` not in the allowlist.** Some CLIs expect a home directory; L1 hides it by
  design (a tmpfs). At L0 the sandbox honours the spec env map as given, so the
  caller may add `HOME` inside the account sign-in folder when the level allows.

## Platform differences

Linux is the tested path (sandbox L0/L1). The version probe and argument building
are platform-neutral; Windows/macOS sandbox levels are reported unavailable by the
sandbox module in this task and surface as `sandbox-unavailable` exits here.

## Architect review (2026-12-09)

- **Commit exclusion.** `opencode.json` is added to the checkout's `.git/info/exclude`, so a worker cannot commit local paths or the fencing token into the task branch. A test guards this, and a mutation check confirms the test fails without the fix.
- **Second writer.** The MCP server process opens the controller store directly, which makes it a second writer next to `serve`. The store's fence check runs just before its write transaction, which is safe only with a single writer (store review note).
  - Before workers are wired to `serve` (M1-12), either the MCP server calls the controller over the loopback API, or the store moves the fence check inside the transaction.
  - M1-12 owns this.
