# Tasks: agent-manager ExecutionBackend (M2-07)

## 1. Specification

- [x] 1.1 Proposal with traceability (PRD DW-009/010/023/005; ADR-038/014/022/017/023; GitHub #38)
- [x] 1.2 Design: adapter shape, start/stop sequences, exit mapping, environment/MCP parity, OS differences, no npm dependency (external CLI 0.50.0, Apache-2.0)
- [x] 1.3 Delta spec under ADDED for `worker-execution` (no existing requirement text changes)

## 2. Implementation

- [x] 2.1 `packages/devweft/src/execution/agentmanager/index.ts`: `createAgentManagerExecutionBackend` — L1/L2 refusal, eligibility + version + fenced-lease gates, `spawn --json` start, session-state polling to `ExecutionExit` reasons, `kill` then `archive` stop on only the created session, MCP `opencode.json` parity, redactor registration, uncleared-environment reporting
- [x] 2.2 Export-only re-export in `packages/devweft/src/execution/index.ts`
- [x] 2.3 Config key `executionBackend` in `packages/devweft/src/config/schema.ts` (default `process`, user-only trust direction)

## 3. Selection wiring

- [x] 3.1 `packages/devweft/src/cli/serve.ts` marked blocks: `executionBackend` option, backend selection in `createServeDispatcher`, config read in `runServe`

## 4. Tests (node:test, fake CLI runner — never the real CLI)

- [x] 4.1 `packages/devweft/src/execution/agentmanager/agentmanager.test.ts`: definition/version gate, absent-CLI unavailable, L1/L2 refusal, ineligible/stale/out-of-range gates, visible runner-native start shape, MCP file parity, uncleared-environment record, finished→completed / dead→crashed / vanished→crashed, kill-then-archive own-session-only stop, idempotent stop, spawn-failure refusal
- [x] 4.2 Real-CLI contract test behind `DEVWEFT_AM_CONTRACT=1` (skipped otherwise; creates one session, kill+archives only it)

## 5. Checks

- [x] 5.1 `npm run check` green (1007 tests, 1005 pass, 2 skipped, 0 fail)
- [x] 5.2 `openspec validate m2-07-agent-manager-backend --strict` green

- [x] Lead architect reviews, archives and updates status
