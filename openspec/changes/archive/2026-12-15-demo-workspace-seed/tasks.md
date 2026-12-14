# Tasks

## 1. Demo seeder (`scripts/demo/seed.ts`)

- [x] 1.1 CLI + guards: parse `--home` (required, absolute), `--force`, `--seed` (default 1); refuse non-empty home without `--force` before any write; refuse relative paths and the live platform home (`Platform.paths({}).data`) even with `--force`; with `--force`, clear only `<home>/{config,data,logs,cache}` and `<home>/projects/`. Check: unit tests in 2.1 assert refusals leave a sentinel file untouched.
- [x] 1.2 Demo repositories: create 3 real git repos under `<home>/projects/<id>` (`git init -b main`, initial commit with README, `docs/*.md`, `src/index.ts`, `openspec/changes/*/proposal.md` + `tasks.md`); register each via `store.addProject({ id, repositoryPath, targetBranch: 'main' })`. Check: `git -C <repo> log` shows the initial commit after a run.
- [x] 1.3 Controller lifecycle: fixed mutable clock (`2026-12-15T08:00:00Z` + seed-derived offsets over ~12 h) shared by `openStore` and `createController` (fake free candidates, `trainingConsent: true` projects); create ~42 tasks across the 3 projects and drive each to its target status through legal edges only — `tick` promotion/leasing, `markRunning`, `checkpoint(stopWork)`, `completeTask`, `recordReview`, `requestChanges`, `integrate`, `approveMerge`, `cancelTask`, `holdTask`, `blockTask`, `applyAttemptExit`, retry exhaustion to `failed`. Check: test 2.1 counts per status match design.md table.
- [x] 1.4 Attempts, leases, evidence: for leased/running/checkpointed tasks acquire leases (far-future TTL) and `recordAttempt` pid-less rows where the task stays live-bearing; record one redacted `log` evidence artefact per completing attempt via `createEvidenceStore.record`. Check: reopened store shows attempts with null pid and evidence rows per seeded completing task.
- [x] 1.5 Integration merges: for integrated/approved-merge tasks, branch `task/<id>-<slug>` from `main`, commit a small change, `git merge --no-ff` into `ai/integration` (argv array), capture the merge SHA, then `controller.integrate` + `store.appendEvent(integration-recorded { mergeSha, ... })`. Check: `git -C <repo> rev-parse` resolves every recorded SHA.
- [x] 1.6 Knowledge + accounts: `createKnowledgeIndex({ dataRoot, projectRoot }).sync(projectId)` per project after repo creation; seed fake provider accounts via `accounts` helpers — `demo-free` signed-in, `demo-quota` signed-in with finite pause, `demo-standby` signed-in with expired pause, `demo-disabled` signed-out. Check: `documentCount(projectId) > 0` and account statuses as designed.
- [x] 1.7 CLI entry: `node scripts/demo/seed.ts --home <dir>` prints a per-status count summary and exits 0; module exports `seedDemoHome(options)` for the test. Check: real run in task 3 prints counts in under 30 s.

## 2. Tests (`scripts/demo/seed.test.ts`)

- [x] 2.1 Failing-first test: seed a temp home via `seedDemoHome`; assert per-status task counts (42 total), 3 registered projects, knowledge `documentCount > 0` per project with no cross-project hits, evidence rows recorded, integration SHAs resolve in the demo repos, provider account states; assert non-empty home without `--force` is refused with contents unchanged, and relative/live homes are refused. Check: `node --test scripts/demo/seed.test.ts` green.

## 3. Documentation and validation

- [x] 3.1 `scripts/demo/README.md`: prerequisites (Node ≥ 24, git), seed command, `--force` semantics, then `DEVWEFT_HOME=<dir> devweft serve --port 0` (or the repo's `node packages/devweft/src/main.ts serve`) and where the API token lives (`<home>/config/api-token`). Check: README commands copy-paste runnable.
- [x] 3.2 Run checks: `npm run -s typecheck`, `node --test scripts/demo/seed.test.ts`, `openspec validate demo-workspace-seed --strict` and `openspec validate --all --strict`; tick this file. Check: all exit 0.
- [x] 3.3 Real run evidence: seed a `/tmp` home, start `devweft serve --port 0` with `DEVWEFT_HOME` pointed at it, `curl` the tasks API with the token from `<home>/config/api-token`, report per-status counts; stop the server. Check: counts match the test's expected table (proves D4 survival through reconciliation + first tick).
- [ ] 3.4 Lead architect (not the worker): review diff, rerun checks, archive the change, update PROJECT-STATUS.md / SESSION-HANDOVER.md, commit and push.
