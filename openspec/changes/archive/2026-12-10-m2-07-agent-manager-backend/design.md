# Design: `agent-manager` ExecutionBackend (M2-07)

## Context

ADR-038 §2 defines two `ExecutionBackend` adapters. `process` shipped in M1-10; `agent-manager` is this change. The living `worker-execution` spec already requires the adapter's contract (CLI-only calls with `--json`, `runner-native` label, L1 refusal, unclear environment, exit-reason mapping) but no code implements it. The installed CLI is Agent Manager 0.50.0 (Apache-2.0), verified on this machine by the integration matrix; `agent-manager --version` prints `agent-manager 0.50.0`.

Only the new adapter module may call the CLI (living spec, "Version is exact-pinned behind the port"). No npm dependency is added: the CLI is an external program probed like an agent CLI, so there is no licence to record beyond Apache-2.0 for the external tool itself.

## Decisions

### D1. Adapter shape

`createAgentManagerExecutionBackend(options)` in `packages/devweft/src/execution/agentmanager/index.ts`, exported through `execution/index.ts`, implementing the existing `ExecutionBackend` port (`start`, `stop`, `versionCheck`, `definitions`). It returns no process `pid`; the handle carries `label: 'runner-native'`, `level` echoed from the request (label is what records isolation — `ExecutionHandle.level` is a `SandboxLevel` type and cannot hold `runner-native`, so the label string carries it, matching how the process adapter surfaces `sandboxHandle.label`), the session id in `detail`, and `pid: undefined`.

Gates mirror the process adapter order: L1/L2 refusal first (policy), then eligibility (`eligible()`), then version range, then the fenced lease (`controller.markRunning`). A stale token therefore starts nothing and spawns no CLI call. `definitions()` returns the single shipped definition: command `agent-manager`, version args `--version`, parser `parseVersionOutput`, tested range `>=0.50.0 <0.51.0`.

### D2. Start sequence

1. Refuse `level` `L1`/`L2` with `StartRefusedError` (isolation is `runner-native`; a task requiring L1 is refused, per the living spec scenario). L0 input is accepted but the handle label is `runner-native`, never `L0`.
2. Eligibility check identical to the process adapter's.
3. Version probe through the injected runner: `agent-manager --version`; unparsable or out-of-range refuses with the found version. A missing executable (ENOENT) refuses with a clear `agent-manager CLI not found` reason — `versionCheck` reports `available: false` instead of crashing.
4. `controller.markRunning(taskId, owner, token)` — stale token propagates, nothing spawns.
5. Write the same per-checkout `opencode.json` MCP registration as the process adapter (shared helper) when `mcpServerPath` is set, including the `.git/info/exclude` entry. The capability/socket never enter the file.
6. Spawn: `agent-manager spawn --tool opencode --model <provider/model> --directory <checkout> --name devweft-<taskId>-<attempt> --prompt <prompt> --json`. `--json` returns the created session row (`id`, `name`, `tool`, `directory`, `status`). A non-zero spawn exit or unparsable output refuses the start with the CLI's stderr detail; the lease was already marked running, so the controller's existing refusal path (serve records `attempt-refused`) applies.
7. Poll `agent-manager sessions --json` (injected runner, interval injectable) for the created session id until it reaches a terminal status or `stop` is called.

Task id and attempt in the session name: the task id is a DevWeft id (kebab-case by construction) and the attempt is the lease count from `controller.getTask(taskId)?.attempt`, the same source the process adapter uses.

### D3. Exit-reason mapping

Session `status` values observed from `sessions --json` are `finished` and `dead` (plus `running` while live). Mapping to `ExecutionExitReason`:

| Session state | Exit reason |
|---|---|
| `finished` (and no stop requested) | `completed` |
| `dead` without a stop request | `crashed` |
| any state after `stop(handle, reason)` | `killed` with that `stopReason` |
| session row absent from `sessions --json` without a stop request | `crashed` (row gone while the lease is open is worker loss) |
| spawn/probe failure before any session exists | start refused; no handle |

`code` is `0` for `completed`, `1` otherwise, `signal: null`. `taskComplete` resolves true when the controller row reaches `awaiting-review` (same store observation as the process adapter) or when a `task_complete` line was seen; `checkpoints` resolves the observed checkpoint count (0 when unobservable — a visible session offers no stdout stream to count from; the controller row is the source).

`onOutput` emits nothing for `agent-manager` sessions: Agent Manager owns the pane; `read --json` is screen text, not a log stream, and feeding screen scrapes into the per-attempt log would corrupt it. Deferred: if a later change wants log capture, it goes in `design.md` of that change (screen-scoped, redacted), not here. This is the one named deferral for the "Output lines are captured per attempt" scenario, which is a `process`-adapter requirement.

### D4. Environment and MCP wiring

Agent Manager starts the session process itself, so DevWeft cannot clear its environment (ADR-038). The adapter:

- registers selected-account secret values (length ≥ 8) with the shared redactor exactly as the process adapter does, so `read` output and logs never leak them;
- does **not** inject `buildWorkerEnv` output into the session — there is no spawn-time env argument for it in the `spawn` CLI (`--env` names a user-defined profile, values owned by the user, not per-attempt DevWeft variables);
- records in the handle `detail` and via the logger that the environment was not cleared by DevWeft, satisfying "agent-manager worker environment is reported".

MCP wiring is identical to the process adapter: the same `opencode.json` (task id, owner, fencing token, checkout path) is written into the checkout before spawn, and `attemptSocketPath`/`capability` ride in the worker environment only. Because the session is a visible pane, the worker still reaches the controller only through its per-attempt socket (ADR-017 single writer holds: this adapter never opens the store; it uses the injected `Controller` read/markRunning seam only).

### D5. Stop: kill then archive, own sessions only

`stop(handle, reason)` records the stop reason (first one wins, idempotent), then runs `agent-manager kill <sessionId> --json` followed by `agent-manager archive <sessionId> --json`, on the session id returned by **this adapter's own spawn** — never a name lookup, never another session. Both calls are best-effort: a session that already finished is archived without error. A second `stop` after exit is a no-op. The exit promise resolves `killed` with the stop reason once the session leaves `running`/`waiting`-type states or the row disappears.

Safety invariants (also the test contract):

- The adapter stores the session id from its spawn response and only ever addresses that id.
- Tests inject a fake runner; the real CLI is touched only by the `DEVWEFT_AM_CONTRACT=1`-gated contract test, which creates one session and kill+archives only that id.

### D6. Backend selection and availability

New config key `executionBackend` (string-enum `['process', 'agent-manager']`, default `'process'`, trust `user-only`: selecting a runner-native adapter is an operator/host decision, so a project file can never widen to it silently; the narrower direction is `process`). `serve` reads it and constructs the matching backend in `createServeDispatcher`'s backend block (marked block, kept small for parallel workers). `options.backend` still wins when injected (tests).

Absent CLI: `versionCheck` returns `available: false` with detail `agent-manager CLI not found`; `start` refuses with the same clear reason. Serve never crashes because the CLI is missing — dispatch records `attempt-refused` through the existing path.

### D7. No direct process spawn outside the adapter

The living `worker-sandbox` spec ("All processes start only through SandboxBackend") names this adapter as the single exception, labelled `runner-native`. The adapter therefore spawns only the `agent-manager` CLI itself (argument array, no shell), via the injected runner (default: `node:child_process` `execFile` with a timeout). Everything else it does not spawn.

### D8. OS differences

- **Linux**: primary target; `agent-manager` runs sessions under tmux. Version probe and `sessions --json` behave as verified.
- **macOS**: Agent Manager supports macOS panes; the adapter's CLI calls are identical. No platform branch is needed in the adapter.
- **Windows**: Agent Manager's Windows path goes through psmux and is unverified (ADR-038 risk). The per-attempt Unix socket cannot be bind-mounted the way the process adapter does on Windows (process adapter refuses in M1; M6 named-pipe parity). For this adapter the socket path is passed through unchanged when the host provides one; Windows parity is deferred with the process adapter's M6 item — no silent fallback is introduced here.
- Session-name quoting and `--directory` paths use argument arrays (no shell), so spaces in checkout paths are safe on every OS.

## Open questions settled

- Handle `level` type cannot hold `runner-native`: the label string carries it; `level` echoes the request. Settled in D1.
- Whether `read` screen text feeds the attempt log: no (D3 deferral).
- Whether spawn passes `--worktree`: no — DevWeft owns the checkout (ADR-038); `--directory` points at it.

## Risks

- Upstream CLI drift: mitigated by the version range gate and the gated contract test (ADR-038).
- `sessions --json` polling cost on large session lists: acceptable at DevWeft's scale; interval is injectable for tests.
- A session that finishes on its own is archived only on `stop`; a finished visible session staying in the list is the familiar Agent Manager behaviour the user chose by opting in.

## Architect review (2026-12-10)

Accepted as written. `execFile` with an argument array (no shell); Agent Manager parses Go-style flags, so values cannot become flags; stop kills then archives only the session id this adapter spawned; the checkout is DevWeft-owned (never `--worktree`); `executionBackend` defaults to `process` and is user-only (`order` trust), so a repository file cannot select visible sessions. The real-CLI contract test is opt-in (`DEVWEFT_AM_CONTRACT=1`) and has not been run against the live manager.
