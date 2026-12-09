## Why

M1-10 (GitHub #26): the walking skeleton has a controller (M1-06), sandbox (M1-05), checkout (M1-09), store, log, config, platform and models modules, but nothing starts a worker. The `worker-execution` living spec requires a DevWeft-owned `ExecutionBackend` port whose default `process` adapter starts an agent CLI's headless mode through `SandboxBackend`, clears its environment to an allowlist plus the selected account's variables, streams output to the per-attempt log through the shared redactor, kills the whole process tree on stop, and maps every exit to one reason; the `task-lifecycle` spec requires DevWeft-hosted MCP task tools (`task_complete`, `checkpoint`) that pass the fencing check before any state change. This change implements both modules and settles the two open questions left by `2026-12-09-integration-first-alignment` (which `opencode run` flags are non-interactive; how the MCP server is configured into a headless run) and the applicable questions of `2026-12-09-worker-execution-sandbox`.

## What Changes

- New `execution` module (`packages/devweft/src/execution/`): the `ExecutionBackend` port (`start`, `stop`, `doctor`-style version reporting) and the `process` adapter. One agent-CLI definition ships: OpenCode 2.4.x, `opencode run --format json --model <provider/model> --title <task> <prompt>` (never `--worktree`, never `--auto`). Start validates the lease through the controller's fenced `markRunning` before any process exists; the environment is built from scratch (allowlist plus selected-account variables only); checkout mounts come from the checkout module; output lines are redacted and logged per attempt; stop is whole-tree and idempotent; exit reasons follow the mapping table in `worker-execution`. A `doctor` check reports an out-of-range CLI version as unavailable with the found version.
- New `mcp` module (`packages/devweft/src/mcp/`): a minimal hand-written stdio JSON-RPC MCP server exposing `task_complete` and `checkpoint`. Every call carries task id, owner and fencing token from its environment and is applied through the controller's fenced calls only; a stale token is refused with no state change. The process adapter writes a per-checkout `opencode.json` (never the global OpenCode config) registering this server for the worker.
- Delta specs: MODIFIED `worker-execution` requirements gain the process-backend scenarios (version gate, MCP server configuration, `opencode.json` registration, exit-reason/side-effect split); ADDED requirements state the agent-CLI definition shape, the per-attempt log wiring, and logs that never kill the task. Requirement statements stay under 500 characters with no prose under them; mechanics live in `design.md`.

## Impact

- PRD: DW-005, DW-009, DW-023.
- ADR-014 (execution boundary, as amended by ADR-038), ADR-018 (MCP for agents), ADR-022 (worker isolation, cleared environment, whole-tree kill), ADR-038 §2 (`process` adapter), ADR-039 (development operations). No ADR conflicts; no new dependency (Node built-ins only); no packages installed.
- GitHub #26.
- EXECUTION.md: scenario 1 (workers commit in isolated checkouts), scenario 3 (interrupted worker resumes from checkpoint), scenario 5 (per-account environment), scenario 9 (crash keeps checkout and checkpoints).

## Out of scope

- The `agent-manager` adapter (M2; ADR-038 §2). Its scenarios stay in the living spec and are not modified here beyond being left untouched.
- Restart reconciliation (M1-12), the CLI (M1-11), controller wiring that calls `start` on lease (M1-11), and fetch-back for review.
- Real model calls: tests use a fake agent CLI script; a real-OpenCode smoke test exists only behind `DEVWEFT_REAL_OPENCODE=1` and is skipped by default.

## Owner approval required

None. No new dependency, no ADR change, no spend, no install, no GitHub settings change.
