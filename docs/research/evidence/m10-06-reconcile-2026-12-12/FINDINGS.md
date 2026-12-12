# M10-06 reconcile findings — idle worker, REVIEW claim, PR #97

Date: 2026-12-12 (Asia/Dhaka, ~23:52 +06:00 observed). Host: Linux
`HP-EliteBook-850-G8`, kernel `7.0.0-48-generic Ubuntu x86_64`, Node
`v24.21.0`. This is a reconciliation report only: no worker work was
discarded, no session was killed, no claim was released, and nothing was
committed or pushed to `docs/foundation` by this investigation.

Skills applied: see §9.

## 1. Executive summary

- **The M10-06 implementation is complete and committed on its branch,
  except for one uncommitted test addition.** The committed head
  `7250371` (`task/m10-06-protected-exec-paths`, identical locally and on
  `origin`) contains the full implementation, tests, and OpenSpec change.
  The idle worker `c5ba1b22` added one guarded real-macOS Seatbelt test
  (+53 lines) that is **uncommitted in its worktree only** — it is not on
  the PR, not on `origin`, and not on `docs/foundation`.
- **Nothing from M10-06 is integrated into `docs/foundation`.** Foundation
  (local `45a37ba`, origin `ccc1da3` — see §3 note) has **zero**
  `protectedPaths` code, the PR head is not an ancestor of foundation, and
  the change is still live (not archived) in the worker worktree.
- **PR #97 is an open draft, CI-only by design**, based on
  `docs/foundation`, head `7250371299c95246241d2e3376fdd054036249bc`.
  All five checks at that SHA passed on 2026-12-11, including
  `sandbox-os (macos-latest)` and `sandbox-os (windows-latest)`. Those
  passes cover the **committed** code only — the uncommitted macOS test
  has **never run on macOS anywhere**. Linux results in this report are
  Linux evidence only and are not presented as macOS proof.
- **Integration is mechanically clean but procedurally blocked.** A
  `git merge-tree` dry run of current `docs/foundation` + PR head exits 0
  with no conflicts, and foundation has not touched any of the 12 PR files
  since the merge base. The blocker is procedural, not technical: REVIEW
  claim `f7f40df3` (OA-20) is held by Claude session `92f67aac`, which is
  errored on its weekly quota and is not the lease holder. Per OA-20 and
  the task instruction, this claim was **not** released and must not be
  force-released by anyone except its owner.
- **Worker `c5ba1b22` is idle, alive, and preserved.** It finished its
  last turn reporting the macOS test to the architect (message 218) and is
  waiting. It should not be killed or archived until the architect
  completes REVIEW/integration; its worktree is the sole copy of the
  uncommitted test.

## 2. Sessions and claims (Agent Manager, observed 2026-12-12)

| Session / task | State observed | Notes |
|---|---|---|
| `c5ba1b22` `impl-m10-06-protected-exec-paths` (OpenCode) | `running: true`, status `idle`, not archived, dir `.../m10-06-protected-exec-paths` | Last turn: "Added 'macOS L1 Seatbelt: protected bin inside a writable cache refuses writes, log stays writable' … (+53 lines, the only change, uncommitted on top of the architect's commits)". Reported to `92f67aac` (message 218) for commit/push and macOS CI read on PR #97. Idle at prompt, 74.1K context (37%). |
| `92f67aac` `architect` (Claude, primary) | `running: true`, status `errored`, dir `/home/sadi/Projects/DevWeft` | Pane shows "You've hit your weekly limit · resets Dec 13, 3pm (Asia/Dhaka)". Also shows watchdog/cross-session messages stating leadership is with `architect-backup-cursor` (epoch 7) and later that Codex is the active architect — i.e. this session is **not** the lease holder. **Not killed, not revived, not replaced by this investigation.** |
| `f7f40df3` REVIEW M10-06 (architect only) | `in_progress`, owner `92f67aac`, `mine: false` | Depends on `46c929a0` (done). **Not released.** Only the owner session can release it (OA-20). |
| `18b40109` IMPL-M10-06-RECONCILE (this task) | Claimed by this session `a6d95b18` from `pending` (was free) | Mine: `true` after claim. Do not finish OA-20; do not release `f7f40df3`. |

No other session holds the reconcile claim. The primary architect
session was only **read** (`read_session`); no message was sent to it, and
it was not killed/archived/revived.

## 3. Git state — exact

### 3.1 Worker worktree (`m10-06-protected-exec-paths`)

```
branch: task/m10-06-protected-exec-paths
HEAD:   7250371299c95246241d2e3376fdd054036249bc  "M10-06: lint fixes (endsWith)"
origin/task/m10-06-protected-exec-paths: 7250371299... (identical — no ahead/behind)
status:  M packages/devweft/src/sandbox/sandbox.test.ts   (only dirty file)
```

Commit history of the branch tip (3 commits ahead of its merge base):

```
7250371 M10-06: lint fixes (endsWith)                                   (1 file, +1/-1)
42721ee Merge docs/foundation into task/m10-06-protected-exec-paths     (parents dd376b4 + 38aa1c0)
dd376b4 M10-06: protect host-executed paths inside writable agent folders (#92)  (12 files, +921/-56)
```

### 3.2 Integration branch (`docs/foundation`)

- Local `docs/foundation` = `45a37ba890854a9972fd619c3e4644c8f2de80b4`
  ("docs: start product-completion mandate wave; publish local website
  preview URL").
- `origin/docs/foundation` = `ccc1da3e8513902c9e22b968fe4aab1e1164303c`
  ("docs(ops): drop Grok cutover from owner-gated next-step list").
- The reconcile worktree `task/m10-06-reconcile` sits at `ccc1da3`
  (1 behind local foundation, 0 ahead; clean tree). **Local foundation is
  1 commit ahead of origin foundation** — the architect must push or
  reconcile that before using foundation as the merge target, or merge
  against `origin/docs/foundation` explicitly. This report does not push.
- Merge base of PR branch and both foundations: `38aa1c0` ("Merge m9-01
  (#83)"). Since that base, foundation changed **372 files**; the PR
  changed **12 files**; overlap = **none** (verified by set intersection
  of `git diff --name-only`):

```
foundation changed since base: 372
PR changed since base:         12
overlap: []
```

- `git merge-tree --write-tree docs/foundation HEAD` (worker worktree)
  exited **0** (clean dry-run merge, tree `b85e4bcb…`). Content-level
  merge is expected to be conflict-free; semantic re-validation is still
  required after the real merge (see INTEGRATE-PLAN).
- `git merge-base --is-ancestor HEAD docs/foundation` → **false** (and
  false for `origin/docs/foundation`): the PR head is not integrated.
- `git grep protectedPaths docs/foundation -- packages/devweft/src` →
  empty: foundation has no M10-06 sandbox/execution changes. (The
  reconcile worktree, based on foundation, likewise has no matches.)

### 3.3 Reconcile worktree (this investigation)

```
branch: task/m10-06-reconcile, HEAD ccc1da3, clean before this report
```

Only the two evidence files in this directory were written here. Nothing
was committed by this investigation (task also forbids committing to
foundation; any commit of this evidence belongs on
`task/m10-06-reconcile` per the task body, at the architect's direction).

## 4. PR #97

From `gh pr view 97` (2026-12-12):

| Field | Value |
|---|---|
| Number / title | #97 "M10-06: protect host-executed paths (CI only)" |
| State | OPEN, **draft** (`isDraft: true`) |
| Base | `docs/foundation` |
| Head | `task/m10-06-protected-exec-paths` @ `7250371299c95246241d2e3376fdd054036249bc` |
| URL | https://github.com/saddam0509/DevWeft/pull/97 |
| Size | 12 files, +921 / −56 |
| Reviews | `latestReviews: []`, `reviewDecision: ""` (none recorded) |
| mergeable / mergeStateStatus | `UNKNOWN` (GitHub had not computed it at query time) |
| Body | "Draft PR to run the macOS and Windows sandbox jobs for M10-06 (#92). It is merged locally after review." |

Checks at head SHA `7250371…` (run `48762360408`, 2026-12-11, all
COMPLETED/SUCCESS):

```
check                       pass  2m25s  2026-12-11T10:20:49Z
typecheck                   pass    12s  2026-12-11T10:18:36Z
sea                         pass    31s  2026-12-11T10:18:56Z
sandbox-os (macos-latest)   pass    18s  2026-12-11T10:18:42Z
sandbox-os (windows-latest) pass    42s  2026-12-11T10:19:07Z
```

**Critical scope limit:** this CI run exercised the **committed** head
`7250371` only. The uncommitted +53-line macOS test (§5) postdates the
commit and has no CI run. The green `sandbox-os (macos-latest)` job must
not be cited as proof that the new guarded test passes on macOS — on
macOS that test would execute for the first time only after it is
committed and pushed. The existing committed macOS tests that did run
in CI (the pre-M10-06 Seatbelt suite) are a different set from the new
protected-bin test.

## 5. The uncommitted change (sole dirty file in worker worktree)

`git diff --stat`: `packages/devweft/src/sandbox/sandbox.test.ts | 53 +++`
— 1 file, +53 lines, no deletions/modifications to existing lines.

It adds, immediately after the existing
`'macOS L1 Seatbelt confines writes to listed paths'` test:

> `macOS L1 Seatbelt: protected bin inside a writable cache refuses writes, log stays writable`
> (guarded by `skip: darwinOnly`, timeout 60000)

Behaviour (mirrors the committed Linux L1 proof):

- Builds a scratch "home": writable `.cache/opencode` (passed as
  `agentWritablePaths`) with protected `.cache/opencode/bin` (passed as
  `protectedPaths`) holding a fake `rg` containing `original-rg`, plus a
  writable `log/` subfolder.
- Runs `/bin/sh -c` under the real Seatbelt backend (`createSandboxBackend().run(..., 'L1')`,
  `network: false`) and asserts: `rg` is readable (`rg-present`);
  `touch bin/new-evil` is refused; overwriting `bin/rg` is refused;
  writing `.cache/opencode/log/run.log` succeeds.
- Verifies on the host afterwards: `rg` content unchanged, no
  `new-evil` file exists, log content is `ok`.
- Skips cleanly when not on macOS (`darwinOnly`) or when host L1 is
  unavailable (`hostSandboxSkip('L1')` → `t.skip(reason)`), matching the
  neighbouring macOS tests' pattern.

This is a **test-only** addition: no production code changes, no new
exports, no dependency. It closes the documented gap in the design
("Open questions: Seatbelt last-match-wins … proven by the real guarded
macOS test in CI", design.md L144–147; proposal.md L73–75) — **but only
once it is committed, pushed, and observed green on a macOS runner**.
Until then the macOS Seatbelt ordering claim rests on (a) the committed
text-ordering tests in `seatbelt.test.ts` and (b) the pre-existing
committed macOS CI jobs, neither of which executes this protected-bin
scenario under `sandbox-exec`.

## 6. Local test evidence (this Linux host, 2026-12-12)

All runs: `node --test …` on Node `v24.21.0`, Linux. **None of these runs
prove macOS or Windows behaviour**; macOS/Windows tests skip with reasons
on Linux by design.

### 6.1 Worker worktree — `packages/devweft/src/sandbox/sandbox.test.ts`

```
ℹ tests 64
ℹ pass 48
ℹ fail 0
ℹ skipped 16
ℹ duration_ms 1674
EXIT:0
```

Skipped (16): 15 macOS/Windows-only tests with reason `macOS only` /
`Windows only`, **including the new protected-bin test**
(`﹣ macOS L1 Seatbelt: protected bin inside a writable cache refuses writes, log stays writable … # macOS only`).
The 6 extra tests vs. foundation (64 vs 58) are the 5 committed M10-06
sandbox tests (bubblewrap argv ordering ×3, absent-path, win32 advisory
detail) + the 1 uncommitted macOS test. This matches the worker's own
report ("64 tests, 48 pass, 0 fail, 16 skipped; the new test skipped with
reason 'macOS only'").

Note: an earlier identical run in this investigation was terminated with
SIGTERM (exit 143, no output) — treated as a harness/timeout artefact,
not a test failure; the immediate rerun completed cleanly (above). The
architect should re-run once after merge regardless.

### 6.2 Reconcile worktree (foundation baseline) — same file

```
ℹ tests 58
ℹ pass 43
ℹ fail 0
ℹ skipped 15
ℹ duration_ms 1831
```

(Foundation has no `protectedPaths` tests; delta vs. worker worktree is
exactly the M10-06 additions.)

### 6.3 Worker worktree — related suites

`node --test packages/devweft/src/execution/l1-paths.test.ts
packages/devweft/src/sandbox/seatbelt.test.ts
packages/devweft/src/cli/doctor.test.ts`:

```
ℹ tests 52
ℹ pass 51
ℹ fail 0
ℹ skipped 1
```

Includes the committed Seatbelt text tests (deny-write after allows at
L1, read-only at sealed L2, absent path emits nothing). These are
**text/profile assertions on Linux**, not live `sandbox-exec` execution.

### 6.4 OpenSpec validation (worker worktree)

`openspec validate m10-06-protected-exec-paths --strict` →
`Change 'm10-06-protected-exec-paths' is valid`. The change directory
still exists live at `openspec/changes/m10-06-protected-exec-paths/`
(proposal/design/tasks/specs + `.openspec.yaml`); there is no
`openspec/changes/archive/*m10-06*` entry, and the living spec
`openspec/specs/worker-sandbox/spec.md` contains no `protected` text —
i.e. **not archived, not yet folded into living specs**. Task 5.4
("Lead architect reviews, archives and updates status") is the sole
unticked box in the change's `tasks.md`; all other boxes (1.1–5.3) are
ticked.

## 7. What the committed implementation does (for the reviewer)

Summary of committed `dd376b4` (+ `7250371` lint fix), 12 files:

- `packages/devweft/src/execution/index.ts` (+80): `protectedHomeFolders`
  on `AgentCliDefinition`; OpenCode declares cache `bin` and cache
  `node_modules`; `resolveAgentProtectedPaths` returns only existing
  paths strictly inside a writable declared folder (never creates);
  `start()` wires `protectedPaths` into the launch spec at L1/L2 (and
  records it at L0 as advisory).
- `packages/devweft/src/sandbox/index.ts` (+146/−~50): `SandboxSpec.protectedPaths`;
  Linux bubblewrap emits `--ro-bind` for each existing protected path
  **after** every writable bind (ordinary, `agent*` L1-only, and L2),
  with home-covering filtering retained; macOS Seatbelt grants
  read/exec/map on protected paths and emits trailing
  `(deny file-write* (subpath …))` after the write allowances (L1 and
  L2), with darwin launch-cwd + `realpathSync` resolution; Windows L0
  handle detail names protected paths as advisory (no confinement
  claimed natively; WSL2 reuses the Linux path).
- `packages/devweft/src/cli/doctor.ts` (+13) / `doctor.test.ts` (+41):
  per-agent `protected:` text lines and JSON `protected` field next to
  L1 agent paths; absent ⇒ nothing listed.
- Tests: `l1-paths.test.ts` (+216: resolver rules, declaration, launch-spec
  wiring, scratch-home guard test over every shipped definition);
  `sandbox.test.ts` (+132 committed: argv order L1/L2, absent-path,
  win32 advisory); `seatbelt.test.ts` (+63: text ordering L1/L2,
  absent-path).
- OpenSpec change `m10-06-protected-exec-paths/` (proposal 75 lines,
  design 147 lines, delta spec 35 lines, tasks 27 lines) — traceability
  DW-022, ADR-022/023/042, GitHub #92. Real-install inspection recorded
  in design.md: `~/.cache/opencode/bin/rg` and `bin/opencode-pty/…` are
  host-executed; everything else in the writable folders is data only.

Security intent (unchanged from proposal): code executed by the host
outside the sandbox must never be writable from inside it. The writable
cache folder stays writable (logs/output); only its executable
subfolders become read-only.

## 8. Gaps and risks (honest list)

1. **macOS live-proof gap (primary).** The trailing Seatbelt deny-write
   ordering is asserted as profile **text** in committed tests and will
   be asserted **live** only by the uncommitted test — which has never
   run on macOS. Do not approve the macOS claim on Linux evidence. The
   fix is cheap: commit the test, push the branch, read the
   `sandbox-os (macos-latest)` job for a run whose head SHA includes the
   test (see INTEGRATE-PLAN step 4). If Seatbelt's last-match-wins
   semantics differ in practice, that CI run is where it will surface.
2. **Windows is advisory by design, not confinement.** Native Windows is
   L0-only; `protectedPaths` is recorded and named in doctor/detail but
   nothing enforces it. This is the documented design decision (D4,
   ADR-022/023) and matches how all mount lists behave at native L0; the
   `sandbox-os (windows-latest)` CI pass does not change this. Reviewers
   must not describe Windows as "protected" without the word "advisory".
3. **Foundation drift must be re-validated, not assumed.** 372 files
   changed on foundation since the merge base (none overlapping the PR),
   and merge-tree is clean — but the PR branch is based on an older
   foundation (`38aa1c0`). After merging, the full check suite
   (typecheck/lint/tests/OpenSpec validate) must run on the merged tree;
   a clean merge is not a green build. In particular re-run
   `l1-paths.test.ts` guard tests against current definitions (new agent
   definitions added since `38aa1c0` must also be covered by the guard
   test's "every shipped definition" walk — verify, don't assume).
4. **Local vs. origin foundation divergence.** Local `docs/foundation`
   (`45a37ba`) is 1 commit ahead of `origin/docs/foundation` (`ccc1da3`).
   The integrating architect must reconcile/push foundation first (or
   merge against origin explicitly) so the merge target is unambiguous.
   This investigation did not push anything.
5. **PR #97 metadata is stale.** It is still a draft titled "(CI only)",
   body says "merged locally after review", `mergeable: UNKNOWN`, no
   reviews recorded. Before merging via GitHub (if that route is chosen)
   the draft must be marked ready and mergeability recomputed; if the
   local-merge route is chosen instead, PR #97 should be closed with a
   pointer to the integrating commit. Either way #92 remains OPEN until
   the architect closes it post-integration.
6. **REVIEW claim is stuck on an errored, non-holder session (OA-20).**
   `92f67aac` holds `f7f40df3` but is quota-errored and not the lease
   holder (epoch 7). Agent Manager only allows the owner to release.
   Recovery is recorded as exhausted (2/2) in OA-20; revive was refused
   (process still running). The only legitimate unblock is the owner
   session running a turn again (quota resets Dec 13, 15:00 Asia/Dhaka)
   and releasing, or an owner/operator-directed transfer outside this
   task's authority. **This investigation did not release, force-release,
   or finish `f7f40df3`, and INTEGRATE-PLAN must not be executed as a
   substitute REVIEW.**
7. **Worker worktree is a single point of loss for the uncommitted test.**
   Session `c5ba1b22` is idle but alive; the +53-line test exists only
   there. Do not kill/delete/archive that session or wipe the worktree
   before the test is committed (INTEGRATE-PLAN step 2). Conversely, do
   not send it new work until the architect decides — it already reported
   (message 218) and is awaiting instruction.
8. **No Windows/macOS local proof was produced by this investigation.**
   Host is Linux-only; all local skips are expected. CI is the only
   macOS/Windows evidence source, and for the new test there is
   currently **no** CI evidence at all.

## 9. Skills applied

- **graphify** (only skill named for this task): loaded via the skill
  tool; used `graphify query "protectedPaths sandbox"` (BFS from
  `SandboxBackend`/`SandboxSpec`/`SandboxLevel` entry nodes in
  `packages/devweft/src/sandbox/index.ts`), `graphify path sandbox
  protected` (no directed path — reported as-is, retried conceptually via
  query results), and `graphify explain sandbox` (ambiguous across 7
  nodes; disambiguated by the query output). Graph findings were then
  verified against source files and `git` state before being relied on,
  per repo rules. No graph rebuild/`update` was run (investigation only;
  workers never commit `graphify-out/`).
- No other skills were loaded. In particular `openspec-explore` (listed
  as optional in the task body) was **not** needed: the existing
  `m10-06-protected-exec-paths` change, its tasks, and `openspec
  validate --strict` answered the spec questions directly.

Skills applied: graphify

## 10. Preservation statement (what was NOT done)

- Primary/architect session `92f67aac`: read-only inspection only. Not
  killed, not revived, not archived, not sent messages about releasing.
- Worker `c5ba1b22`: read-only inspection only. Not killed/archived;
  worktree untouched (still 1 dirty file, the +53-line test).
- Claim `f7f40df3`: **not released**, not finished, not altered.
- Branch `docs/foundation`: not committed to, not pushed to, not merged.
- PR #97 / issue #92: not modified, not commented on, not closed.
- No Linux result is claimed as macOS or Windows proof anywhere above.
