# Tasks: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)

## 1. Specification

- [x] 1.1 Create change `m10-01-agent-plugins`: `proposal.md`, `design.md`, delta specs for `agent-plugins` (new), `setup-discovery` and `cli`; verify with `openspec validate m10-01-agent-plugins --strict`

## 2. Discovery plugin detection (failing-first)

- [x] 2.1 Failing-first: `packages/devweft/src/discovery/detect.test.ts` additions — fake runner: Claude `plugin list --json` installed/not-installed/missing/bad-JSON, Codex JSON supported/unsupported (`installed: null`), OpenCode `tokeneconomizer.ts` file present/absent (EGM `null`), order tokeneconomizer-then-egm, one bad probe leaves the scan intact
- [x] 2.2 Implement `plugins` in `packages/devweft/src/discovery/types.ts` + `detect.ts` (`DiscoveryAgent.plugins`, `DiscoveryPlugin`, probe helpers, `isSymlinkRecognized` option) and export via `index.ts`

## 3. Agent plugins module (failing-first)

- [x] 3.1 Failing-first: `packages/devweft/src/agentplugins/agentplugins.test.ts` — catalogue offers with exact `changes` text and per-agent state; install refused without `confirm === true`, for non-human principals, and for non-installable agents (no command run); Claude TE install exact argv (clone at pinned commit, marketplace add, install, `te config set toolprune=propose --global`) with a fake runner and no shell; EGM Claude exact argv; OpenCode symlink created only after confirmation (existing non-symlink target refused); a failing step stops the sequence with argv-so-far returned; report mapping from the recorded `te status` fixture, per-row omission on failure, 60 s cache
- [x] 3.2 Implement `packages/devweft/src/agentplugins/types.ts`, `catalogue.ts`, `install.ts`, `report.ts`, `index.ts` (pinned commit `7993da53b42288263e2837c96707a2fc30f90066`, data-root clone under `agent-plugins/`)

## 4. API routes (failing-first)

- [x] 4.1 Failing-first: `packages/devweft/src/api/agent-plugins-route.test.ts` — catalogue read (read scope), install delegation with `{agent, confirm}` body, malformed body 400, absent seam 501, unauthenticated 401, remote principal refused by the in-route human gate before delegation
- [x] 4.2 Add `agent-plugins` / `agent-plugin-install` routes and `AgentPluginsSeam` in `packages/devweft/src/api/api.ts` + `index.ts`; extend `DiscoveryReportSeam` (optional `plugins`) and `DashboardSeam` (optional `tokenEconomizer`)

## 5. Serve wiring

- [x] 5.1 Wire in `packages/devweft/src/cli/serve.ts`: `isSymlinkRecognized` seam into discovery, lazily-built agentplugins service over the process runner (data root, home, config base, discovery state), `agentPlugins` seam into `createApiServer`, install wrapped with `requireHumanPrincipal`, `dashboardView` augmented with the cached TE report (omitted when empty/failing)

## 6. CLI (failing-first)

- [x] 6.1 Failing-first: `packages/devweft/src/cli/setup.test.ts` additions — injected client: `setup plugins` list rendering + `--json`, install prompt declined exits 2 without dialling, `--yes` posts `{agent, confirm: true}` and prints commands, unreachable exits 4; help table in `packages/devweft/src/cli/cli.test.ts` covers `setup` usage mentioning `plugins install`
- [x] 6.2 Implement `setup plugins` / `setup plugins install` in `packages/devweft/src/cli/setup.ts` (prompt via `io.prompt`, overlay pattern), extend `SETUP_USAGE`, global `USAGE` and `COMMAND_USAGE` in `packages/devweft/src/cli/index.ts`
- [x] 6.3 Failing-first: status TokenEconomizer lines in `packages/devweft/src/cli/cli.test.ts` (or dashboard-path test) — injected/dashboard fixture: lines print when rows present, unchanged when absent
- [x] 6.4 Implement the dashboard read + lines in the `status` case of `packages/devweft/src/cli/index.ts`

## 7. Sandbox binds and doctor (failing-first)

- [x] 7.1 Failing-first: `packages/devweft/src/execution/l1-paths.test.ts` additions — `resolveTokenEconomizerBinds`: state folder bound only when it exists, plugin folder bound read-only only when the symlink exists (resolved target's directory), absent ⇒ empty; launch spec at L1/L2 carries the binds in ordinary mounts
- [x] 7.2 Implement `resolveTokenEconomizerBinds` + L1/L2 wiring in `packages/devweft/src/execution/index.ts`; add the matching info line (text + JSON) in `packages/devweft/src/cli/doctor.ts` with a doctor test

## 8. Gates and real-machine evidence

- [x] 8.1 `npx tsc --noEmit -p .` zero errors; `npm run check` green, also with `CI=true`; `openspec validate m10-01-agent-plugins --strict` green
- [x] 8.2 Real-machine evidence: from a scratch `DEVWEFT_HOME`, run `devweft serve` (background), then `devweft setup detect` and `devweft setup plugins`; paste output (plugins detected for Claude Code and OpenCode) in the task report; no real install performed
- [x] 8.3 Tick every task above except 8.4; leave this box unticked:
- [x] 8.4 Lead architect reviews, archives and updates status
