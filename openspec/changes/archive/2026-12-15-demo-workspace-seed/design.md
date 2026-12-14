# Design

## Context

UF-11 wants every Web UI and TUI page filled with realistic data so the real look can be judged. The task (R-U06 / `b5af5785`) is explicit about the mechanism: `scripts/demo/seed.ts` run with `node scripts/demo/seed.ts --home <dir>`, writing *only through the real public paths* the tests already use — the CLI, controller API or store APIs — never hand-written database rows; deterministic (fixed seed and clock), idempotent (refuse a non-empty home unless `--force`), fast (under 30 s); plus a README and one test that seeds a temp home and checks counts per status.

Verified facts about the current codebase (read at apply time):

- `Platform.paths({ home })` (ADR-032) resolves `<home>/{config,data,logs,cache}`; `runServe` opens the store at `<data>/devweft.db` and the API token at `<config>/api-token`. Seeding a demo home = `ensureRoots` + `openStore(join(roots.data, 'devweft.db'))` + `createEvidenceStore({ store, dataRoot: roots.data })` + `createKnowledgeIndex({ dataRoot: roots.data, projectRoot })`.
- The controller (`createController`) owns legal transitions: `createTask` (draft), `transition`, `markRunning`, `checkpoint`, `completeTask` (running → awaiting-review + queued review row), `blockTask`/`limitPause` (fenced), `cancelTask`, `recordReview` (awaiting-review → reviewed/rejected, stamps the queued review), `integrate` (reviewed → integrated; without an integration seam this is the legacy bare transition, so the seeder does the real `git merge` itself and records it), `approveMerge` (integrated → approved-merge, human actors only), `tick()` (draft promotion, leasing via eligibility, expiry sweep).
- Leases and attempts are store-level: `store.acquireLease` + `store.recordAttempt`, fenced by `(owner, token)`. `checkpoint`/`completeTask`/`blockTask` assert the fence, so a seeded running task needs a live lease created through the store first.
- `store.insertTask` accepts an arbitrary `status` and `createdAt` — the seeder deliberately does **not** use that to jump states (that would be a hand-written row shortcut past the lifecycle the task asks to use); every seeded task reaches its final status through controller transitions and store lease/attempt calls, with only the clock advanced between steps.
- Serve startup runs `reconcileStartup` before the first tick: open attempts whose identity cannot be proven are recorded `attempt-ambiguous` and left blocked, never interrupted. Seeded attempts therefore use pid-less `recordAttempt` rows (the legacy shape `listOpenAttempts` surfaces with null identity), so a seeded `running`/`leased` task survives a serve restart instead of being swept back to `ready`. Leases are seeded with a far-future TTL so the tick expiry sweep does not return them either.
- `store.appendEvent` timestamps come from the store clock (`now` option of `openStore`). A mutable injected clock gives the 12-hour spread: each lifecycle step is performed at its narrative time.
- Knowledge entries are not a table: `KnowledgeIndex.sync(projectId)` walks the project root (git-aware classification, secret-path exclusion) and indexes docs/specs/code. Seeding demo repos with real `README.md`, `docs/*.md`, `src/*.ts` and `openspec/changes/*/tasks.md` and then calling `sync` produces genuine knowledge entries per project.
- Provider/agent state lives in `accounts` (`addAccount`, `recordSignIn`, `recordSignOut`, `recordLimitPause`): signed-in = active, finite `pausedUntil` = quota-limited, signed-out = disabled/standby; `pausedUntil` in the past with `resetSource` naming the demo = standby/read-capable. No credential material exists anywhere in the store (ADR-021).
- Evidence is content-addressed files under `<data>/evidence/` via `createEvidenceStore.record` (redacted text kinds). The seeder records a log artefact per completed attempt through that port, so evidence rows and files are real.
- Integration merge SHAs: the task asks for merge SHAs on integrated tasks. The demo repos are real git repos; the seeder creates a task branch from `main`, adds a small commit, merges it into `ai/integration` with `git merge` (argv array, no shell), reads the merge commit SHA, then records `integration-recorded { mergeSha, targetBranch: 'ai/integration', taskBranch }` through `store.appendEvent` and moves the task with `controller.integrate()` (legacy bare transition, no seam). The SHA in the event is the real merge commit in the demo repo. This mirrors what serve does with its integration seam (checkout plumbing), reproduced at the git level the seeder can honestly perform offline.

## Goals / Non-Goals

**Goals:**

- `node scripts/demo/seed.ts --home <dir>` fills a fresh demo home in under 30 s, offline, deterministically.
- Every write goes through a public port the tests use: `node:fs`/`node:child_process` for the demo repos, `Platform.ensureRoots`, `openStore`/`Store`, `createController`, `createEvidenceStore`, `createKnowledgeIndex`, `accounts` helpers.
- 3 projects × ~40 tasks covering every status family, 12 h of events, knowledge synced, provider accounts in active/quota-limited/standby/disabled states, approvals (review verdicts + merge approvals).
- `--force` is the only way to re-seed a used home; a non-empty home without it is refused before anything is written.
- One test seeds a temp home and asserts counts per status, project registration, knowledge document counts and refusal behaviour.

**Non-Goals:**

- A `devweft demo` CLI command (the task fixes the script interface).
- Changing serve, controller, store or knowledge behaviour; the seeder consumes them as-is.
- Seeding the owner's real home, `~/.local/opt/devweft-review`, or any path outside `--home`.
- Real provider calls, credentials, or fake rows that bypass the lifecycle (no `insertTask` status jumps, no direct SQL).

## Decisions

### D1. Public paths only; the controller owns every status change

**Decision:** Tasks are created with `controller.createTask` (draft) and moved exclusively with controller methods (`transition`, `tick`, `markRunning`, `checkpoint`, `completeTask`, `recordReview`, `integrate`, `approveMerge`, `cancelTask`, `blockTask`, `applyAttemptExit`). Leases/attempts use `store.acquireLease`/`recordAttempt`; reviews are queued by `completeTask` and stamped by `recordReview`; evidence uses `createEvidenceStore.record`; knowledge uses `KnowledgeIndex.sync`; accounts use the `accounts` module helpers over the store.

**Alternatives considered:** (a) `store.insertTask` with final statuses — rejected: it writes rows the lifecycle never produced, exactly what the task forbids, and the resulting event/audit history would be fiction in the wrong shape. (b) Driving the HTTP API — rejected: serve would need to be running (and would dispatch workers); the in-process ports are the same public paths the tests use and are deterministic.

### D2. One mutable clock, advanced between lifecycle steps

**Decision:** `openStore(path, { now })` and `createController(store, { now })` share a mutable `clock` variable. Seeding starts at a fixed epoch (`2026-12-15T08:00:00Z` plus a deterministic per-step offset derived from `--seed`, default `1`) and advances it task by task, so `createdAt`/`updatedAt`, event `createdAt`, lease expiries, checkpoint times and review times all land inside a ~12 h window ending at the final seed instant. Determinism: same `--seed` → same timestamps, same ids, same counts.

**Alternatives considered:** Seeding everything at one instant and back-dating rows — rejected: back-dating requires bypassing the store (timestamps are written from its clock), and a single instant makes worker-state history/KPI trends flat and useless for judging pages.

### D3. Real git repos, real merges, real SHAs

**Decision:** Each demo project is a real repo created under `<home>/projects/<id>` with `git init -b main`, an initial commit (README, `docs/`, `src/index.ts`, `openspec/changes/<change>/tasks.md` + `proposal.md`), then per integrated task a branch `task/<id>-<slug>` with one commit merged into `ai/integration` via `git merge --no-ff`. The merge SHA is captured with `git rev-parse` and recorded in the `integration-recorded` event. Fixture files are ordinary fake content (no real people/companies, no secrets — the knowledge classifier's secret-path rules are respected by construction: no `.env`, no key files).

**Alternatives considered:** (a) Fabricated hex SHAs in events — rejected: the pages under review display them as links/facts; a fake SHA that resolves to nothing fails the "realistic data" purpose and the owner's skim. (b) Checking out worktree clones like serve does — rejected: unnecessary weight; a local branch+merge in the demo repo produces the same observable artefacts (branch, merge commit, SHA) offline.

### D4. Seeded running/leased tasks carry pid-less attempts and far-future leases

**Decision:** For tasks left `running` (and the one left `leased`), the seeder acquires a lease through the scheduler (`tick` with a free fake candidate) or `store.acquireLease`, records the attempt with `recordAttempt` and **no pid/startTicks/bootId**, and uses a lease TTL of 7 days at seed time. On the next `devweft serve`, `reconcileStartup` classifies these as ambiguous (identity unprovable) and leaves them in place; the expiry sweep ignores them. This matches the pre-migration-3 legacy shape the store already supports.

**Alternatives considered:** (a) Recording the seeder's own pid — rejected: pid reuse/start-tick guessing could make reconciliation verdict `gone` (or worse, kill an unrelated process group); ambiguous is the honest, safe verdict. (b) Short TTLs mimicking live work — rejected: the first serve tick would sweep them to `ready`/`retryable` and the seeded state would vanish before the owner sees it.

### D5. Refusal and idempotence: empty-or-absent home, `--force` to redo

**Decision:** Before writing anything, the seeder checks the target home: absent or containing no entries → seed; non-empty without `--force` → refuse with a clear message and non-zero exit, writing nothing. With `--force`, the home's `config`/`data`/`logs`/`cache` roots and `projects/` are removed and recreated (the parent directory is never removed). The home path itself must be absolute (relative paths are refused to avoid seeding a stray directory in the cwd) and must not be the process's real `DEVWEFT_HOME`/platform home — comparing against `Platform.paths({}).data` refuses the owner's live home outright.

**Alternatives considered:** (a) Overwriting in place — rejected: stale rows from a previous seed would double counts and break determinism. (b) Marker-file detection — rejected: an empty directory check plus `--force` is simpler and cannot be fooled by a half-seeded home.

### D6. Provider/agent states without credentials

**Decision:** Fake providers are seeded purely as `accounts` rows: `demo-free` (signed in — active), `demo-quota` (signed in + limit pause until a fixed future instant — quota-limited), `demo-standby` (signed in, pause expired — standby/read-capable), `demo-disabled` (signed out — disabled). Worker identities in leases/events use `demo-free/demo-worker/...` owner strings. Nothing calls a provider; candidates passed to the seeder's controller are fake free entries used only so `tick()` leasing produces honest `eligible:<owner>` transitions.

**Alternatives considered:** Vault keys — rejected: keys are credential-adjacent metadata and the task forbids credentials; account state alone populates the pages.

### D7. Files and structure

**Decision:** `scripts/demo/seed.ts` (CLI + `seedDemoHome` export for the test), `scripts/demo/seed.test.ts` (node:test, seeds a temp home, asserts counts/refusal/knowledge), `scripts/demo/README.md`. Imports: only `node:` built-ins and `packages/devweft/src/**/index.ts` ports (`platform`, `store`, `controller`, `evidence`, `knowledge`, `accounts`), via relative paths with `.ts` extensions, erasable TypeScript. The script locates the repo root from its own URL so it runs from any cwd via the absolute path in the task (`node scripts/demo/seed.ts --home <dir>`).

## Seed shape (the ~40 tasks)

Statuses follow the living `task-lifecycle` edges. Counts (asserted by the test):

| Status | Count | How reached |
| --- | --- | --- |
| draft | 4 | `createTask` with missing objective/acceptance (incomplete drafts stay draft) |
| ready | 4 | promoted complete drafts whose dependencies are satisfied, left unleased (seeder leases manually) |
| leased | 1 | tick-leased, never started (pid-less attempt, far-future lease) |
| running | 3 | tick-leased + `markRunning` (pid-less attempts) |
| checkpointed | 2 | `checkpoint(..., { stopWork: true })` |
| blocked | 4 | `blockTask` (fenced) / `holdTask` owner-hold |
| retryable | 3 | `applyAttemptExit` crashed → retryable (kept below maxAttempts) |
| awaiting-review | 5 | `completeTask` (review queued) |
| reviewed | 3 | `recordReview` pass |
| rejected | 2 | `requestChanges` / `recordReview` fail |
| integrated | 5 | `recordReview` pass + real git merge + `integrate` |
| approved-merge | 2 | `approveMerge` human after integrate |
| failed | 2 | retryable at maxAttempts → tick fails it (`retries-exhausted`) |
| cancelled | 2 | `cancelTask` |

Total: 42 tasks across 3 projects (14/14/14), 12 `openspec/changes/*` folders in the demo repos with `tasks.md` checkboxes mirroring task outcomes. Evidence: one `log` artefact recorded per completing attempt (awaiting-review and beyond). Knowledge: one `sync` per project after repo creation (documents ≥ 3 per project asserted).

Implementation notes (apply-time corrections, discovered by running the real paths): the controller's `candidates` option is a plain array, not a function, so the seeder passes `[]` and acquires every lease manually via `store.acquireLease` + `store.incrementAttempt` (the same writes tick leasing performs); tick is used only for draft promotion and retry exhaustion. `tick()` phase 1 releases `checkpointed` tasks back to `ready`, so checkpointed, running and leased tasks are seeded after the final tick, with a no-tick promotion helper. The spec delta's ready/integrated counts were reconciled to the concrete 42-task list (ready 4, integrated 5).

## Open questions

- None blocking. Two judgement calls recorded for the architect: (1) the fixed seed epoch `2026-12-15T08:00:00Z` — chosen so the demo window ends "today" for the owner; (2) `--force` deletion is confined to the four platform roots + `projects/` inside the given home and refuses the live platform home. If the architect prefers different defaults, they are one-line changes in `seed.ts`.

## Platform differences

Git is invoked with argv arrays (no shell) so Windows works; repo paths use `node:path`. File modes (0700 roots) come from `Platform.ensureRoots`. The seeder itself is POSIX/Windows agnostic beyond that.
