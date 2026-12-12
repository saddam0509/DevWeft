# Continuous-scheduling runtime evidence (2026-12-13)

**Scope.** Runtime evidence for the living `continuous-scheduling` spec
(`openspec/specs/continuous-scheduling/spec.md`, DW-004/DW-009/DW-010;
ADR-014/017/021) only. This is **not** release acceptance, not a product
completion claim, and not an M10-06 result. It records what a real `serve`
actually did under an isolated home, plus the existing controller unit
tests that cover the same behaviours.

**Baseline.** Worktree `sched-evidence` reset to `origin/docs/foundation`
at commit `82ccda9bd9676f757fda8ff2745c450287b3b9de`
("docs(evidence): Firefox/WebKit browser pack + SEA upgrade/rollback"),
2026-12-13.

## Verdict (narrow)

| Claim (living spec scenario) | Live serve result | Unit tests |
|---|---|---|
| Blocker isolation: an independent ready task leases/launches while a dependency-blocked sibling stays unpromoted ("Independent task leases while sibling is blocked"; "Unsatisfied dependency blocks only its dependent") | **Observed.** `independent-ready` and `prereq-unfinished` leased + launched (6 `attempt-launched` total) while `blocked-child` remained `draft` attempt 0 throughout, with `queue-blocker` events naming its unresolved dependency at each stage. | Passing (see below). |
| Empty runnable queue is classified, not mistaken for completion ("empty runnable queue is always classified and explained rather than mistaken for completion") | **Observed.** Three `queue-reconciled` events were recorded by the scheduler; none said `complete` while `blocked-child` was outstanding. Final verdict: `unresolved-dependencies`, `taskIds: ["blocked-child"]`. | Passing (see below). |

Limits: the fake worker exits 0 without reporting, so independent tasks
exhaust their retry budget into `failed` — that is the bounded-recovery
path firing, not a successful task completion. No task reached
`awaiting-review`/`approved-merge` in this run, so no `complete` verdict
was (or should have been) produced. Restart-safety, different-provider
recovery, leadership transfer and dispatch-isolation scenarios are
covered by unit tests cited below, not by this live run.

## How the live run was produced

- Entry point: `node packages/devweft/src/main.ts serve` from this
  worktree (Node `v24.21.0` via `~/.nvm/versions/node/v24.21.0/bin/node`).
  A packaged binary was not used: `/tmp/devweft-sea-reinstall-sadi/bin/devweft`
  exists but the task forbids touching that tree, and no other packaged
  binary was conveniently at hand. The package entry exercises the same
  `runCli → runServe → ServeDispatcher.reconcileAndTick → controller.tick()`
  path (1 s serve interval, `serve.ts` lines 4631–4642).
- Isolation: `DEVWEFT_HOME=/tmp/devweft-sched-evidence-sadi/` (fresh,
  created for this run; `config/`, `data/`, `logs/`, `cache/` beneath it).
  Serve bound an ephemeral loopback port (35801 in the citable run, PID
  487657). Ports 44851 and 4173 were already occupied by other processes
  and were not contacted; `/tmp/devweft-sea-reinstall-sadi/` was not read
  beyond confirming its `bin/` listing was off-limits.
- Eligible runner (documented runbook recipe, no network):
  `config set allowedRunners '["local/fake-runner"]'` through the real
  CLI, plus an owner-only `reviewed-overlay.json` (0600) naming
  `local/fake-runner` (access `local`, cost 0/0, context 32000,
  `toolCall: true`, `trainsOnPrompts: false`). A fake `opencode` shell
  script first on `PATH` answers `--version`/`models` and exits 0.
- Project: `project add alpha /tmp/devweft-sched-evidence-sadi/repo`
  (scratch git repo, branch `main`, one init commit).
- Tasks (all `draft` at plan time):
  - `prereq-unfinished` — objective + acceptance, no dependencies.
  - `blocked-child` — objective + acceptance, `--depends-on prereq-unfinished`.
  - `independent-ready` — objective + acceptance, no dependencies
    (planned after Phase A ticks had run).

Note on setup honesty: `task plan --depends-on missing-xyz` (a dependency
id with no task row) is refused at plan time
(`devweft task plan: dependency missing-xyz not found`), so the
missing-dependency scenario could not be created via the CLI in this run.
The live run therefore demonstrates the **unsatisfied-dependency**
scenario (dependency exists but is unfinished, ending `failed`), which
the spec classifies identically (`unresolved-dependencies`). The
missing-dependency and failed/rejected-dependency scenarios are covered
by unit tests (classifier groups `missing` status; scheduler regression
matrix).

## Claim 1 — Blocker isolation (independent work proceeds)

Sequence from the real serve's event stream
(`devweft logs --events --json`, 42 events total; verbatim lines):

```json
{"id":1,"projectId":"alpha","taskId":"blocked-child","kind":"queue-blocker","actor":"scheduler","payload":{"classification":"unresolved-dependencies","dependencies":[{"id":"prereq-unfinished","status":"draft"}]},"createdAt":1797109786827}
{"id":2,"projectId":"alpha","taskId":"prereq-unfinished","kind":"transition","actor":"scheduler","payload":{"from":"draft","to":"ready","reason":"draft-complete"},"createdAt":1797109786827}
{"id":3,"projectId":"alpha","taskId":"prereq-unfinished","kind":"transition","actor":"scheduler","payload":{"from":"ready","to":"leased","reason":"eligible:local/fake-runner","attempt":1},"createdAt":1797109786829}
{"id":5,"projectId":"alpha","taskId":"prereq-unfinished","kind":"attempt-launched","actor":"scheduler","payload":{"token":1,"attempt":1,"owner":"local/fake-runner","pid":487704},"createdAt":1797109786855}
```

and, after `independent-ready` was planned while `blocked-child` was
still blocked:

```json
{"id":20,"projectId":"alpha","taskId":"independent-ready","kind":"transition","actor":"scheduler","payload":{"from":"draft","to":"ready","reason":"draft-complete"},"createdAt":1797109791831}
{"id":23,"projectId":"alpha","taskId":"independent-ready","kind":"transition","actor":"scheduler","payload":{"from":"ready","to":"leased","reason":"eligible:local/fake-runner","attempt":1},"createdAt":1797109791833}
{"id":25,"projectId":"alpha","taskId":"independent-ready","kind":"attempt-launched","actor":"scheduler","payload":{"token":1,"attempt":1,"owner":"local/fake-runner","pid":488010},"createdAt":1797109791861}
{"id":28,"projectId":"alpha","taskId":"blocked-child","kind":"queue-blocker","actor":"scheduler","payload":{"classification":"unresolved-dependencies","dependencies":[{"id":"prereq-unfinished","status":"failed"}]},"createdAt":1797109792832}
```

Status checks during the run agree:

```
$ devweft task status blocked-child        # Phase B and Phase C
blocked-child  draft  attempt 0

$ devweft tasks --project alpha            # Phase C
blocked-child  draft  task/blocked-child-blocked-child  attempt 0
independent-ready  failed  task/independent-ready-independent-ready  attempt 3
prereq-unfinished  failed  task/prereq-unfinished-prereq-unfinished  attempt 3
```

Reading: `blocked-child` never promoted (stayed `draft`, attempt 0, no
lease, no launch) while both siblings promoted, leased
(`eligible:local/fake-runner`) and launched real worker processes
(6 `attempt-launched` events: attempts 1–3 for each sibling). The
siblings end `failed` only because the fake worker exits without a
completion report (`exited-without-report` → `retryable`, budget 3 →
`retries-exhausted` + one `supervision.escalated` each) — bounded
recovery, unrelated to the blocker's presence. The blocker's three
`queue-blocker` events track its dependency's lifecycle truthfully:
`draft` → `retryable` → `failed`.

Code path: `tick()` Phase 2 promotes only dependency-satisfied drafts
and records a deduplicated `queue-blocker` for skipped ones
(`controller.ts` lines 978–995); Phase 4 then leases every
ready/retryable task in id order regardless of blocked siblings
(lines 1020–1038).

## Claim 2 — Empty queue ⇒ reconciliation verdict, never false completion

When nothing leased in a tick, `tick()` classifies each project's
post-tick rows (`classifyEmptyQueue`, `controller/classify.ts`) and
records a deduplicated `queue-reconciled` event (signature re-derived
from the store's latest such event, so restarts stay silent;
`controller.ts` lines 1063–1119). All three verdicts from this run:

```json
{"id":9,"projectId":"alpha","taskId":null,"kind":"queue-reconciled","actor":"scheduler","payload":{"classification":"recoverable-failure","taskIds":["blocked-child","prereq-unfinished"],"reasons":["task prereq-unfinished is retryable with attempts remaining"],"groups":{"unresolved-dependencies":{"taskIds":["blocked-child"],"reasons":["blocked-child depends on prereq-unfinished (retryable)"]},"recoverable-failure":{"taskIds":["prereq-unfinished"],"reasons":["task prereq-unfinished is retryable with attempts remaining"]}}},"createdAt":1797109787828}
{"id":29,"projectId":"alpha","taskId":null,"kind":"queue-reconciled","actor":"scheduler","payload":{"classification":"recoverable-failure","taskIds":["blocked-child","independent-ready"],"reasons":["task independent-ready is retryable with attempts remaining"],"groups":{"unresolved-dependencies":{"taskIds":["blocked-child"],"reasons":["blocked-child depends on prereq-unfinished (failed)"]},"recoverable-failure":{"taskIds":["independent-ready"],"reasons":["task independent-ready is retryable with attempts remaining"]}}},"createdAt":1797109792834}
{"id":42,"projectId":"alpha","taskId":null,"kind":"queue-reconciled","actor":"scheduler","payload":{"classification":"unresolved-dependencies","taskIds":["blocked-child"],"reasons":["blocked-child depends on prereq-unfinished (failed)"],"groups":{"unresolved-dependencies":{"taskIds":["blocked-child"],"reasons":["blocked-child depends on prereq-unfinished (failed)"]}}},"createdAt":1797109796834}
```

Reading: event 42 is the end state — the runnable queue is empty (both
siblings terminal `failed`), one task is still outstanding
(`blocked-child`, `draft`), and the controller's recorded verdict is
`unresolved-dependencies` naming the exact blocker
(`blocked-child depends on prereq-unfinished (failed)`), **not**
`complete`. `complete` requires every row terminal (or none) per
`classify.ts` lines 151–159, so an empty runnable queue with
outstanding work can never be misread as product completion. The
intermediate verdicts (9, 29) show the precedence rule working live:
`recoverable-failure` (a retryable sibling exists) outranks
`unresolved-dependencies` as the headline, while `groups` still carries
the dependency block — the headline never hides the rest.

Serve-loop note: the 1 s interval keeps calling `tick()` +
`dispatchLeased()` until shutdown (`serve.ts` lines 4631–4642); an empty
queue does not stop the loop or emit a completion signal. No separate
"wake" event kind exists — the reconciliation record is the
`queue-reconciled` event above (plus `queue-blocker` per blocked task),
which is the documented mechanism in the spec's design lineage
(ops-continuous-scheduler-reliability D1/D2). Unchanged conditions
dedupe: this run emitted exactly 3 `queue-reconciled` events despite
~15 ticks.

## Unit tests covering the same behaviours

Command (from worktree root):

```
node --test packages/devweft/src/controller/scheduler.test.ts
```

Result: **40 tests, 40 pass, 0 fail, 0 skipped** (356 ms).
Relevant named tests (all in `scheduler.test.ts`):

- `regression matrix: every blocker class leaves independent work leasing (task 6.1)` — dependency-blocked + review-waiting siblings lease around runnable work.
- `classifier: dependency-blocked drafts and blocked dependents are unresolved-dependencies (task 1.2)` — `queue-reconciled` + `queue-blocker` payloads, dedupe over repeated ticks.
- `classifier: no tasks and all-terminal classify complete (task 1.2)` — `complete` only when all-terminal/none; unchanged conditions re-emit nothing.
- `classifier: leased this tick carries no classification; still-leased work is inactivity`.
- `classifier: awaiting-review wins precedence and payload groups every outstanding id`.
- `classifier: quota …; clears on lease`, `classifier: retryable … is recoverable-failure`, `classifier: incomplete drafts … missing-decomposition`, `classifier: owner-only …`, `classifier: per-project isolation`, `tick: classification dedupes unchanged conditions and re-emits on change`, `classifier pure helper: every class and precedence tie`.
- `restart: identical outcomes and no duplicated deduped events (task 6.2)` and `restart: stored eligibility context drives leasing after controller restart (tasks 4.1, 6.2)`.
- `draft with an unsatisfied dependency is not promoted; becomes ready when satisfied`, `ready work continues with no eligible architect`, `review waits with no eligible reviewer and does not block other work`.

Counts are from this run's `node --test` summary (`ℹ tests 40 / pass 40 /
fail 0 / skipped 0`); the file is the ops-continuous-scheduler-reliability
suite (tasks 1.1–3.1, 5.2, 6.1–6.2 plus the pre-existing tick scenarios it
sits beside).

## Reproduction

1. Fresh isolated home, e.g. `DEVWEFT_HOME=/tmp/devweft-sched-evidence-sadi/`
   with a scratch git repo and a fake `opencode` on `PATH` (see above).
2. `devweft config set allowedRunners '["local/fake-runner"]'`; write the
   0600 `reviewed-overlay.json` for `local/fake-runner`.
3. `node packages/devweft/src/main.ts serve` (ephemeral port; read
   `data/livedata.json` for the port).
4. `devweft project add alpha <scratch-repo>`;
   `devweft task plan --project alpha --id prereq-unfinished --objective … --acceptance …`;
   `devweft task plan --project alpha --id blocked-child … --depends-on prereq-unfinished`;
   wait a few ticks; plan `independent-ready` (no dependencies).
5. `devweft logs --events --json` — expect `queue-blocker` for
   `blocked-child`, `attempt-launched` for both siblings, and
   `queue-reconciled` verdicts ending at `unresolved-dependencies` with
   `taskIds: ["blocked-child"]` (never `complete` while it is outstanding).
6. `node --test packages/devweft/src/controller/scheduler.test.ts` —
   expect 40 pass / 0 fail.

## What this does not show

- No release acceptance, packaging, or install evidence (node package
  entry from the worktree, per task item 3).
- No successful worker completion path (`task_complete` → review queue):
  the fake worker never reports, so siblings exhaust retries.
- No live restart, leadership-transfer, quota, or different-provider
  recovery run; those scenarios rest on the unit tests cited above.
- The missing-dependency-id scenario was refused at plan time by the
  CLI and is covered only by unit tests.
- `createdAt` values are the serve's store clock (epoch-ms); PIDs and
  the ephemeral port are run-specific.

Skills applied: graphify (graph queries + `explain` to locate
`tick()`/`classifyEmptyQueue`/`queue-reconciled` before reading source).
