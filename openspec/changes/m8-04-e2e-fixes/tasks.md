# Tasks: M8-04 end-to-end fixes (GitHub #76)

## 1. Specification

- [x] 1.1 Create change `m8-04-e2e-fixes`: `proposal.md`, `design.md`
  (migration 13, projects API/CLI, always-dispatch serve, version single
  source, fresh-token UI bootstrap + HTML spent page, catalogue guidance,
  empty-list markers, TUI connected), delta specs for `store`, `cli`,
  `client-api`, `worker-execution`, `provider-catalogue`, `tui`,
  `skill-intake`, `plugin-intake`, `project-onboarding`; verify with
  `openspec validate m8-04-e2e-fixes --strict`

## 2. Store: projects table (item 1)

- [x] 2.1 Failing-first: `packages/devweft/src/store/projects.test.ts` —
  add/get/list/remove, duplicate refused, reopen persistence (use
  `LATEST_SCHEMA_VERSION`, never pin)
- [x] 2.2 Migration 13 + `StoredProject`/`AddProjectInput` types +
  `addProject`/`listProjects`/`getProject`/`removeProject` in
  `store.ts`/`types.ts`/`index.ts`

## 3. API + handler: project routes (item 1)

- [x] 3.1 Failing-first: project route tests (register→list→remove,
  invalid slug/path refused, duplicate 409, remove-with-live-task 409,
  unauthenticated refused) next to existing api/serve tests
- [x] 3.2 `GET /v1/projects` (read, store-backed), `POST /v1/projects`
  and `DELETE /v1/projects/:id` (local, handler-delegated) in
  `src/api/api.ts`; `handleProjectCommand` in `src/cli/serve.ts`
  (human-principal gate, slug rule, argv-array git work-tree check,
  terminal-status removal guard, live map updates)

## 4. CLI: `project` subcommand (item 1)

- [x] 4.1 Failing-first: `packages/devweft/src/cli/project.test.ts`
  (add prints choices and runs none; list; remove; usage errors)
- [x] 4.2 `src/cli/project.ts` + switch/USAGE wiring in `index.ts`;
  onboarding-choice print after add

## 5. Serve: always dispatch (item 1)

- [x] 5.1 Failing-first: real-serve test additions (dispatcher built with
  no injected `dispatch`; live add/remove updates; dispatch:null opts
  out; injected options still win)
- [x] 5.2 `runServe` real path: shared repositories map from
  `store.listProjects()`, default definitions by `executionBackend`,
  strongest available level from sandbox `levels()` (label logged),
  `mcpServerPath` from `import.meta.url`; keep all injection seams

## 6. Real-CLI E2E (item 1)

- [x] 6.1 `packages/devweft/src/cli/project-e2e.test.ts`: scratch
  `DEVWEFT_HOME` + scratch git repo, fake `opencode` first on PATH
  (commits, exits 0), `allowedRunners` + reviewed overlay (runbook
  pattern), real `runCli` entry, `project add`, `task plan`; assert
  attempt launches, commit on task branch, target branch unchanged;
  skip with reason when git missing

## 7. Version unification (item 2)

- [x] 7.1 Failing-first: version-consistency test (CLI `version`, API
  `/v1/version`, MCP `serverInfo` all equal `VERSION`; package.json
  matches)
- [x] 7.2 `VERSION = '0.1.0'` single source in `src/index.ts`; CLI +
  MCP import it; `packages/devweft/package.json` version `0.1.0`;
  regenerate notices only if `release.ts check` requires

## 8. UI bootstrap (item 3)

- [x] 8.1 Failing-first: bootstrap-mint route test (fresh token per
  call), spent-token HTML page test (strict CSP, no script, no JSON),
  `devweft ui` prints the fresh URL and never reprints the spent one
- [x] 8.2 `POST /v1/ui/bootstrap` (local) + serve `uiBootstrap` seam;
  HTML spent page in `src/api/api.ts`; CLI `ui` mints via API
  (`ui-url.txt` kept at startup, no longer read by `ui`)

## 9. Catalogue guidance + empty lists (items 4–5)

- [x] 9.1 Failing-first: catalogue guidance test (exit 1 kept, guidance
  names the refresh steps and the real snapshot path); skill/plugin
  empty-list marker tests
- [x] 9.2 Guidance in `src/cli/catalogue.ts` on `catalogue_missing`;
  `(no skills)` / `(no plugins)` in `skill.ts` / `plugin.ts` (human
  output only)

## 10. TUI connected state (item 6)

- [x] 10.1 Failing-first: model test (appendEvents from `connecting`
  shows `connected`); `cli/tui.ts` wiring test (first event reports
  connected)
- [x] 10.2 `appendEvents` marks `connected`; interactive wiring calls
  `onStatus('connected')` on first event

## 11. Runbook + checks

- [x] 11.1 Add the `project add` step to
  `docs/operations/RELEASE-0.1-RUNBOOK.md`
- [x] 11.2 `npx tsc --noEmit -p .` 0 errors; `npm run lint` clean;
  `npm run check` green (also `CI=true`); `npm run web:build` +
  `node scripts/release.ts check`; `openspec validate
  m8-04-e2e-fixes --strict` green

## 12. Integration

- [ ] Lead architect reviews, archives and updates status
