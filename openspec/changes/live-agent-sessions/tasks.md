# Tasks

## 1. Adapters and the `~` fix

- [x] 1.1 `execution/cli-adapters.ts` adapter table with interactive/headless/resume argv, efforts, known models; flags checked with each `--help`; proof `execution/cli-adapters.test.ts`
- [x] 1.2 `adapterDefinition` with `candidateModel: false`, `home`-base sign-in folders, Claude/Codex MCP args; `execution/index.ts` appends `mcpArgs`, skips opencode.json for them; proof same test + `cli/serve-dispatch-task-agent.test.ts`
- [x] 1.3 `~` expanded in `definitionFor` and at seeding; `migrateTildeAgentCommands` rewrites legacy rows at serve start; proof `serve-dispatch-task-agent.test.ts` (tilde test)

## 2. Per-task agent and model

- [x] 2.1 Migration 31 `tasks.agent_id/model`; `TaskRow`, `TaskFieldUpdate`, insert/read/update; proof `sessions/sessions.test.ts` (store test), schema-version tests bumped to 31
- [x] 2.2 Controller create/edit validation; serve `POST /v1/tasks` and `edit` pass the fields; `serializeTask` returns them; proof controller test in `serve-dispatch-task-agent.test.ts`
- [x] 2.3 Dispatch launches the named agent with `StartInput.model`; unknown refuses; proof `serve-dispatch-task-agent.test.ts`

## 3. Session core (`src/sessions/`)

- [x] 3.1 `SessionHost` port and tmux adapter on the private socket; proof `sessions/tmux.integration.test.ts` (real tmux)
- [x] 3.2 `agent_sessions` table and store methods; proof store test
- [x] 3.3 Service: create (adapter/shell argv, cwd confinement, worktree), list/get with exit reconcile, screen, send, resize, kill, revive, events; proof `sessions/sessions.test.ts` with a fake host
- [x] 3.4 Worktree create and plumbing merge-back with dirty/checked-out/conflict refusals; proof worktree test
- [x] 3.5 Screen stream with change-only frames and stop-on-last-unsubscribe; proof subscribe test + integration SSE

## 4. API

- [x] 4.1 `SessionsSeam` and the routes in `api/api.ts` (`agents/clis` before `agents/:id`); proof integration test over HTTP
- [x] 4.2 `GET /v1/agents/clis` probe (`sessions/clis.ts`), no prompt sent
- [x] 4.3 `GET /v1/tasks/:id/transcript` bounded tail and normalised turns; proof transcript test
- [x] 4.4 serve wires `createSessionsSeam` (home = data root, tasksRoot = logs/tasks)

## 5. CLI and doctor

- [x] 5.1 `devweft session list|new|attach|send|kill|revive`; proof `cli/session.test.ts`
- [x] 5.2 `sessions-tmux` doctor row

## 6. Close

- [x] 6.1 Full devweft suite and typecheck green; results recorded below
- [x] 6.2 `openspec validate live-agent-sessions --strict`
- [x] 6.3 `classifySessionWaiting` reuses `classifyWorkerOutput` patterns from workers/states.ts
- [x] 6.4 `screen()` method updates status and emits `session-waiting`/`session-running` events
- [x] 6.5 Tests in `sessions/classifier.test.ts` and `sessions/sessions.test.ts` for waiting status transitions
- [x] 6.6 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (lead architect, at integration)

## Results

## Antigravity trust for session worktrees (owner 2026-12-24)

- [x] A.1 `sessions/agy-trust.ts`: add a new session worktree to Antigravity's `trustedWorkspaces` when the project folder is trusted; tests in `agy-trust.test.ts` and `sessions.test.ts`
- [x] A.2 Config key `agyTrustSessionWorktrees` (user-only, default true), read by serve

Worker run on 2026-12-23, Linux, tmux 3.6, Node 24.21:

- `node --test --test-concurrency=1 "packages/devweft/src/**/*.test.ts"`: 4049 tests, 4021 pass, 27 skipped, 1 fail. The failure is `D02` in `cli/acceptance/task-lifecycle-e2e.test.ts`, a timing flake: it passed in the previous full run and passes 4/4 when run alone. `journey-e2e` is also flaky on the unchanged baseline (1 of 3 baseline runs failed).
- `scripts/*.test.ts`: 96 tests, 93 pass, 3 skipped, 0 fail.
- New tests: `execution/cli-adapters.test.ts` (6), `sessions/sessions.test.ts` (8), `sessions/tmux.integration.test.ts` (1, real tmux plus HTTP plus SSE), `cli/serve-dispatch-task-agent.test.ts` (4), `cli/session.test.ts` (3). All pass.
- `npm run typecheck`, `node scripts/check-boundaries.ts`: clean. `npm run lint`: no new findings; the 5 baseline findings in unrelated files remain.
- `GET /v1/agents/clis` probe on the owner's machine found claude 2.1.356, codex 0.177.4, cursor-agent→grok 2.0.21, agy 1.5.31 (8 models), opencode 2.6.6 (33 models) and grok 2.0.21. gemini is not installed.
