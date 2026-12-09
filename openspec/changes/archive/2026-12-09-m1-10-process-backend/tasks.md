## 1. Tests first

- [x] 1.1 `packages/devweft/src/execution/execution.test.ts`: fake agent-CLI script in a temp folder (emits stdout/stderr lines including a secret, spawns a grandchild, exits with a chosen code, answers a version probe); harness with a real store+controller leased task, a checkout-shaped temp dir and a capturing logger. Run and confirm failure (module does not exist yet).
- [x] 1.2 Worker-start scenarios: leased task starts with the shared inputs (handle + `output`/`exit`); no lease / stale token → nothing starts; ineligible candidate → nothing starts; out-of-range CLI version is reported unavailable with the found version and no worker starts (living spec: Version is exact-pinned behind the port; Agent CLI version outside the tested range).
- [x] 1.3 Environment scenarios: unlisted parent variable absent; selected account's variables present; another account's variables absent; a later task under a different account carries none of the earlier account's variables (living spec: Environment is cleared to an allowlist plus selected-account variables).
- [x] 1.4 Output scenarios: stdout and stderr lines appear in the per-attempt log with their stream recorded; a secret-shaped line is redacted in the log and the streamed copy; a failing log fs never stops the worker (living spec: Worker output goes to the per-attempt log through the redactor).
- [x] 1.5 Stop/crash scenarios: stop kills a spawned child and grandchild and is idempotent; an unexpected crash keeps the checkout (living spec: Stop and crash kill the whole process tree).
- [x] 1.6 Exit mapping scenarios: clean exit after `task_complete` → `completed`; exit after checkpoint-stop → `completed`; non-zero exit → `crashed`; `stop()` with each reason → `killed` carrying that stop reason; sandbox-unavailable level → `sandbox-unavailable` with no process (living spec: Exit reasons map to task-lifecycle events; Sandbox-unavailable releases the lease and offers L0).
- [x] 1.7 Argument-builder scenario: the shipped OpenCode definition builds exactly `opencode run --format json --model <provider/model> --title <task> <prompt>` and never contains `--worktree` or `--auto`.
- [x] 1.8 `packages/devweft/src/mcp/mcp.test.ts`: hand-written stdio JSON-RPC server over `node:test` — `initialize`, `tools/list` advertises `task_complete` and `checkpoint`; valid-token `task_complete` passes the fencing check and queues review; valid-token `checkpoint` saves a row and keeps the task running; stale-token calls are refused with no state change (living specs: MCP task tools; task-lifecycle MCP task tools).
- [x] 1.9 Registration scenario: start writes `<checkout>/opencode.json` registering the `devweft` MCP server (matching the installed CLI's loaded shape) and never touches the global OpenCode config.

## 2. Implementation

- [x] 2.1 `packages/devweft/src/execution/index.ts`: `ExecutionBackend` port (`start`, `stop`, `versionCheck`, `definitions`), `AgentCliDefinition` (command, argument builder, version probe, tested range), the OpenCode 2.4.x definition, the `process` adapter factory (`createProcessExecutionBackend`) with injectable sandbox/logger/account-env inputs, exit-reason mapping, `opencode.json` registration, and a `doctor` version check. Node built-ins only, erasable TypeScript, relative imports with `.ts`, other modules only through their `index.ts`.
- [x] 2.2 `packages/devweft/src/mcp/index.ts`: minimal stdio JSON-RPC MCP server (`createMcpServer` over injectable streams, `runMcpStdio` CLI entry) exposing `task_complete` and `checkpoint` through the controller's fenced calls, identity from environment. Node built-ins only.
- [x] 2.3 Real-OpenCode smoke test gated on `DEVWEFT_REAL_OPENCODE=1` (skipped by default, no model call in the default suite).

## 3. Verification

- [x] 3.1 `npm run check` passes (boundary check + full `node:test` suite).
- [x] 3.2 `openspec validate m1-10-process-backend --strict` passes.

## Out of scope (later tasks)

- The `agent-manager` adapter (M2), restart reconciliation (M1-12), the CLI (M1-11), controller wiring that calls `start` on lease and fetch-back for review (M1-11).
