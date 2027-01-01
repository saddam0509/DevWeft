# Architect handover record

The single durable record an incoming architect (Claude Code primary; Codex, then native Grok standby; Cursor is retired) reads before acting. Rules: [ADR-040](../decisions/ADR-040-ARCHITECT-FAILOVER.md), amending [ADR-039](../decisions/ADR-039-DEVELOPMENT-OPERATIONS.md) §5. Only the holder of the watchdog lease file writes here.

## Continuous development (standing mandate)

While you hold the lease, complete the approved roadmap continuously: plan → specify → delegate → implement → test → review → correct → approve → integrate → commit → push → update docs → next task. Do not stop for routine approvals, empty-queue assumptions, context compaction, or unrelated owner blockers. Reconcile older “ask before commit/continue” habits against [AGENTS.md](../../AGENTS.md) continuous-development section. Genuine security gates, protected `main`, paid spend and OWNER-ACTIONS items still apply. An empty Agent Manager queue is a signal to open the next eligible wave from DEVELOPMENT-PLAN / living specs / open issues, not to idle.

## Activation procedure (automatic failover, ADR-040)

`W=python3 scripts/ops/devweft_watchdog.py`. The lease is the file `~/.local/state/devweft-watchdog/architect-lease.json`; the `LEASE architect` queue task is retired (finished 2026-12-10).

1. `$W lease check`: exit 0 prints your epoch; exit 3 names the holder. Run it before assigning tasks, claiming a REVIEW task, approving or integrating, and after any interruption (quota, crash, compaction). If it fails, do none of those: you are on standby.
2. If the watchdog activated you, run `$W lease ack` within 10 minutes, or the next backup is tried.
3. Read this file, then PROJECT-STATUS.md, SESSION-HANDOVER.md, AGENTS.md, [OWNER-ACTIONS](OWNER-ACTIONS.md).
4. `git status`, `git worktree list`, `openspec list`; review every IMPL task in state `done` whose REVIEW task is pending.
5. Continue the continuous cycle in AGENTS.md. Commits, merges and pushes by a roster architect that is not the holder are refused by the git guard.
6. Handback is automatic: when the primary has been available for 10 minutes, the watchdog asks the backup holder to reach a safe checkpoint (no merge in progress, clean tree, own REVIEW claims finished or released) and run `$W lease handback-ready`; an idle backup with a clean tree and no REVIEW claims counts as that checkpoint.
7. Planned absence: `$W lease hold --reason TEXT --until ISO-TIME` stops failover until then; `$W lease handover --to NAME` transfers cooperatively. Development pause: `$W pause "reason"` (no failover while paused).

## Architect activation protocol

Identical for Claude (primary), Codex and native Grok (backups). `W=python3 scripts/ops/devweft_watchdog.py`, run from a DevWeft checkout (integration baseline or your worktree). The digest records which revision of the common instructions you loaded; a mismatch is a finding only — it never fails over or revokes the lease.

1. `$W lease check` — exit 0 prints your epoch plus `instructions: matched|mismatch|not acknowledged`; exit 3 names the holder (then you are on standby: do not assign, approve or integrate).
2. `$W instructions digest` — read-only (the MASTER-PROGRAMME task register, §4, is status and is excluded, so register updates never require a re-ack); prints `digest: <sha256>` and one `<sha256>  <path>` line per file (`AGENTS.md`, `docs/planning/MASTER-PROGRAMME.md`, `docs/operations/ARCHITECT-HANDOVER.md`, `docs/operations/WORKER-PROCEDURE.md` in that fixed order).
3. Read the four files (or the ones named in a mismatch), then `$W lease ack --instructions <digest-from-step-2>` — records `acked_instructions` alongside `acked_epoch`. A legacy `$W lease ack` without the argument still works and is reported as `instructions: not acknowledged`.
4. Re-run `$W lease check` — expect `instructions: matched`. If it reports `mismatch`, re-read the changed files named there and repeat steps 2–3; the watchdog sends one bounded notice per new digest and never repeats it for the same digest.
5. `$W status` shows the same state for the lease (`acked_instructions`, `instructions`, `instructions_changed`) — use it after any interruption (quota, crash, compaction) as well as `lease check`.

## Development watchdog

Deterministic supervision outside any model and usage limit: `scripts/ops/devweft_watchdog.py` (Python standard library). It costs zero tokens and messages the lease holder only for a recovery or coordination decision.

- **Lifecycle hooks:** `~/.config/agent-manager/hooks.toml` (machine-local, mode 0600, not in Git) runs `devweft_watchdog.py hook` on `session_state`, `session_start`, `session_kill` and `session_archive`. The handler appends one line to the event file and exits in about 50 ms (limit 5 s). Check with `agent-manager hooks`.
- **Loop:** runs in the un-nested managed terminal `devweft-watchdog`, because `agent-manager task list` needs a caller. It checks every 120 s, and 15 s after any hook event. A lock file allows one instance.
- **State and logs:** `~/.local/state/devweft-watchdog/` (mode 0700): `watchdog.log` (JSON lines, rotated at 2 MB), `events.jsonl`, `state.json`, `config.json` (mode and thresholds), `paused.json`.
- **Worker gate (worker-gate change):** when a `WORKER-REPORT.md` under `~/Projects/DevWeft-wt/*` is new or changed, the watchdog runs the main checkout's `scripts/ops/worker-gate.ts --worktree <dir> --base dev --no-browser` once and messages the lease holder with its PASS/FAIL lines. Review starts from that summary; a FAIL goes back to the worker before any architect reading. CI runs the same gate (with the Chromium browser smoke) on every push and pull request.
- **Commands** (`S=scripts/ops/devweft_watchdog.py`):
  - `python3 $S status`: running pid, mode, pause, architect, queue, open findings, memory and launch policy.
  - `python3 $S start`: types the run command into the `devweft-watchdog` terminal. If that terminal is gone, create it un-nested first (MCP `create_terminal {name: devweft-watchdog, nest: false}`).
  - `python3 $S stop` · `pause "<reason>"` · `resume` · `mode observe|active` · `logs [-n N] [-f]` · `check --dry-run`.
  - Architect lease ([ADR-040](../decisions/ADR-040-ARCHITECT-FAILOVER.md)): `python3 $S lease check` (exit 0 + epoch only for the holder; exit 3 otherwise, naming the holder), `lease ack`, `lease show`, `lease hold --reason TEXT --until ISO` / `lease release-hold`, `lease handover --to NAME`, `lease handback-ready`, `lease reset-freeze`, `lease install-git-hooks [--repo PATH]` / `lease uninstall-git-hooks`. Every architect runs `lease check` before assigning tasks, claiming REVIEW tasks, approving or integrating, and again after any interruption; after a failover activation it also runs `lease ack`.
  - Machine-local git hooks (`pre-commit`, `pre-merge-commit`, `pre-push` in the repo's common git dir) refuse commits/merges/pushes from a roster architect that is not the lease holder. Workers and the owner's shell are unaffected. Install with `lease install-git-hooks`; a pre-existing non-DevWeft hook is chained (kept as `<hook>.devweft-prev` and called first), never overwritten.
- **What it does automatically (mode `active`, verified 2026-12-10):**
  - Terminates verified abandoned `opencode serve --stdio` servers and their same-session children. Verified means: same uid, exact argv, parent not OpenCode, Agent Manager attribution in the environment, the starting agent process gone, and at least 120 s old. It uses SIGTERM, then SIGKILL after 10 s, through a pidfd with the identity re-checked before each signal.
  - Stops DevWeft sessions that are archived but still running, with the native `agent-manager kill`. The row and history are kept.
- **What it only reports:**
  - Worker failures: dead, errored, or agent process gone.
  - Workers waiting, idle while holding a claim, or apparently stalled. A stall needs both screen and CPU time unchanged for 5 minutes.
  - Stale claims, a blocked queue, repeated startup failures, blank starts.
  - Ready or review tasks left untouched while the architect is not working.
  - Memory below 6, 3 or 1.5 GiB available, and process accumulation.
  - Orphans without attribution: observation only.
- **Memory launch policy:** advisory. The watchdog cannot block a launch; architects and workers must respect `status`.
- **Architect lease and failover ([ADR-040](../decisions/ADR-040-ARCHITECT-FAILOVER.md)):** the architect is the holder of `$DEVWEFT_WATCHDOG_HOME/architect-lease.json` (mode 0600, atomic temp+rename under an `fcntl` exclusive lock). The `LEASE architect` queue task is retired and ignored; if no lease file exists the watchdog records blocker `no-lease-file` and creates nothing silently — the documented migration step is `lease init --session <id>` from the current holder. The roster is resolved by session name each pass (`architect` primary, then `architect-backup` Codex, then `architect-backup-grok` native Grok; Cursor was retired on 2026-12-12). For the holder only the watchdog classifies `dead` / `quota` / `context` / `errored-sustained-candidate` / `available` and fails over only after the same class persists for the confirmation window (180 s for dead/quota/context, 900 s for errored-sustained); `working` is always available and idleness is never unavailability. Nothing fails over while paused or while the holder's `lease hold` is active. A transfer increments the epoch, revives the backup if stopped, sends it one activation message (it must run `lease check` + `lease ack` within 10 minutes, else the next backup is tried once), and queues one standby notice for the old holder. Messages are de-duplicated per (epoch, kind); each backup is tried at most once per epoch; at most three transfers per two hours, then failover freezes until `lease reset-freeze`. The watchdog never kills, deletes or archives an architect session and never writes Agent Manager's database. While a backup holds the lease the primary is checked for handback: after the primary has been available 10 consecutive minutes (and past any reset time it showed) the lease enters `handback-pending` and the backup is asked to reach a safe checkpoint (no merge in progress, clean integration worktree, own REVIEW claims finished); it then runs `lease handback-ready` — or, if it is idle with a clean tree and holds no REVIEW claims on two passes, the watchdog treats that as the checkpoint and hands back with a new epoch, an activation message to the primary and a standby message to the backup. A roster architect claiming a REVIEW task while not the holder is reported as a finding.
- **Pause:** maintenance mode keeps observing and cleaning up but sends no messages. It is on now: "owner pause before M2".
- **Rollback:** `python3 $S stop`, delete `~/.config/agent-manager/hooks.toml`, then delete `~/.local/state/devweft-watchdog/`. Nothing else was changed.
- **Limits:**
  - It does not survive a reboot or the end of the tmux server; run `start` again.
  - It does not restart workers itself.
  - Automatic architect failover is provided by the lease file above (ADR-040); set `failover: false` in `config.json` to disable it, and `lease uninstall-git-hooks` removes the fencing hooks.
  - Orphans without attribution are never killed. The 2026-12-09 orphans could not be inspected for attribution before they were cleared, so whether the watchdog would have cleaned them is unproven. If they recur, the process-accumulation alert fires.
  - Evidence: [validation](../research/evidence/agent-manager-architect-failover.md#watchdog-validation-2026-12-10).

### Dispatch (watchdog auto-dispatch, R-B08)

- **List:** the machine-local `$DEVWEFT_WATCHDOG_HOME/dispatch.json` (mode 0600, not in Git) names existing IMPL tasks with slug, branch and worktree under `worktrees_root`. Only listed tasks are ever launched; the tool/model are fixed constants (`opencode`, `omniroute/coding-free-fallback`), never read from config, entries or task text.
- **Commands** (`python3 $S dispatch …`): `add <impl> --review <id> --slug <s> [--branch] [--worktree]` (validates task exists and is not done, slug `^[a-z0-9][a-z0-9-]{1,60}$`, branch `^task/[a-z0-9-]+$`, worktree under the root; refusals exit non-zero and leave the list unchanged), `list`, `remove <impl>`, `pause`/`resume` (gates auto-launch only).
- **Launch:** each active-mode check launches at most one worker for the oldest eligible entry (IMPL `pending`, dependencies done) when all gates hold: mode `active`, not paused, dispatch not paused, valid lease, memory `normal` and free memory minus `worker_reserve_gib` (2.0) at or above `mem_reduce_gib`, 1-minute load below the CPU count, live OpenCode workers below `max_workers` (4), and `dispatch_spacing_s` (180) since the last launch. It creates the worktree from `dev` when missing (never `--force`) and spawns with the standard worker prompt. `check --dry-run` prints the decision and performs no action.
- **Continuation:** a task that returned to `pending` after a release is relaunched with the continuation prompt; a session that ended while holding its claim is revived after `stall_grace_s` (600) with a continue message (the claim stays with that session). At most 2 relaunches/revives per task, then the entry is `escalated` and the holder is notified once. The watchdog never claims, finishes or releases tasks.
- **Idle release:** a dispatched `impl-*` worker whose IMPL task is `done`, or a no-claim `impl-*` OpenCode worker, is stopped with `am_kill` (never archived) after `idle_release_s` (300) idle; architect sessions, terminals and unfinished claim holders are never stopped. Archive stays an architect action after integration.
- **Status:** `status` reports `dispatch` (entries, the last decision and deferral reasons, live worker count, `max_workers`).

## Current state (update at each checkpoint)

- Leader (2026-12-13): Claude primary `architect` session `92f67aac`, lease epoch **14** (owner handover from Grok, acked). Codex `4a0d0f77` and Grok `f1c1843a` on standby.
- Authoritative programme and register: [MASTER-PROGRAMME](../planning/MASTER-PROGRAMME.md) §4. Latest per-session detail: [SESSION-HANDOVER](../../SESSION-HANDOVER.md).
- Integration branch: `dev`; permanent branches are `main`, `dev`, `website` (R-D06, 2026-12-13).
- Watchdog deploy rule: after merging a watchdog change, restart only the watchdog and confirm the `start` event's `source_sha256` equals the tree file.
- Owner blockers: OA-23 (architect commit confirmation), OA-24 (brand emblem), OA-25 (macOS/Windows evidence); #29 + OA-11/15/17; website publication; optional OA-21. OA-20 closed.
- Historical note: `LEASE architect` queue task `d633bdc7` is retired; authority is the lease file only (ADR-040).
- Integrated:
  - M1-01, M1-03 to M1-11 and M1-04b (#17, #19–#27, #30).
  - docs/codex-continuity: Codex OpenSpec skills, failover evidence and OA-11.
  - `dev` has 368 tests (+1 opt-in skip) and 36 valid specs, pushed.
- M1-11 decision: protected-merge approval is disabled in M1 (501 `protected-approval-unavailable`).
  - No trustworthy human authentication exists, and ADR-028 keeps protected merges with the owner.
  - A later milestone needs an authentication-bound approval before re-enabling it.
- M1-12 (#28) and M1-13 (#29, code) are integrated. Baseline 7cef225: 409 tests, release check ok, 35 specs.
  - #29 stays open, labelled awaiting-owner, until the owner runs scenarios 8, 9 and 10 (OA-11) and tags the release.
- M1-14 (#31) is integrated (fc9dba6): the reviewed local overlay file. Baseline fc9dba6: 443 tests, 35 specs.
  - The owner writes `<config root>/reviewed-overlay.json` (runbook prerequisite section); `serve` then launches the reviewed runner.
- OA-12 resolved 2026-12-10: the owner asked the architect to kill the 22 orphaned `opencode serve --stdio` processes (21 killed; one fresh process tied to the running worker kept). The next worker started normally. About 32 archived, finished OpenCode sessions still have live processes; closing them is the owner's call.
- Drafted, not queued: the M2 priced-candidate resolution spec, on branch `docs/spec-m2-priced-candidate-resolution` (4efcddd). It is acceptable as written and is queued with M2.
- 2026-12-10: the development watchdog is installed and validated (section above). M2 is paused until the owner approves it (OA-13); the watchdog is in maintenance pause.
- 2026-12-10: M2 opened (OA-13 approved). Plan table in DEVELOPMENT-PLAN § M2 tasks; issues #32–#38. Baseline d2f936d.
  - In flight, one worktree each under `../DevWeft-worktrees/`: M2-01 `m2-01-catalogue` (IMPL 909903bd / REVIEW 02d3baa0), M2-02 `m2-02-priced-resolution` (a4730b32 / b76fd393), M2-03 `m2-03-accounts` (e7c05c91 / 71db13b1), M2-04 `m2-04-merit-ranking` (b3d7f4ae / 15f605f8), M2-06 `m2-06-leadership` (b62d01b7 / efeca596).
  - Store migration versions reserved: 4 catalogue, 5 accounts, 6 leadership. Expect small merge conflicts in `store/store.ts` and CLI registration; resolve them at integration.
  - M2-05 waits for M2-02; M2-07 waits for OA-3; M2-08 (serve wiring, release 0.2 gate) waits for M2-01 to M2-06.
  - Model check: one M2-01 worker came up on a local Ollama model instead of `omniroute/coding-free-fallback`; it was stopped before doing any work and replaced. Check each new worker's footer model line after spawning.
- 2026-12-10: M2 wave 1 integrated, baseline `6a9acea`.
  - Merge order followed the migration order: M2-02 33a926a, M2-04 fd58f7e, M2-05 3aefe85, M2-01 f64792f, M2-03 a173b36, M2-06 6a9acea. The REVIEW tasks are finished, issues #32–#37 are closed, and all workers are stopped and archived. The worktrees are kept.
  - Review lessons:
    - Workers twice wrote CLIs that opened the store directly (M2-01, M2-03). Every store write goes through `serve` (ADR-017); state this in each task.
    - Workers twice put new requirements under MODIFIED (M2-03, M2-05). `openspec validate` passes, but the archive aborts. Run the scratchpad `check-delta.py` (MODIFIED must exist; ADDED must not; scenario counts are kept) before archiving.
    - Schema-version tests follow `LATEST_SCHEMA_VERSION`; never pin a number.
- 2026-12-10: the M2-08 change `m2-08-serve-wiring` is merged (b7742d4) and applied by two workers. The release 0.3 plan is in DEVELOPMENT-PLAN § M3 and M4 tasks (cfc8ca1).
  - In flight (slug: IMPL / REVIEW):
    - M2-08a `m2-08a-candidates`: 25845d15 / 9e9767af
    - M2-08b `m2-08b-leadership-wiring`: 3d4faabd / bd16ec20 (both #39)
    - M3-01 `m3-01-knowledge-index`: 3159fef4 / d5671b1c (#40)
    - M3-03 `m3-03-skill-intake-core`: c909f27f / 7260bb28 (#41)
    - M3-06 `m3-06-test-evidence`: c1c6a1c0 / f9218d62 (#42)
    - M4-01 `m4-01-git-remote`: c115e201 / 14fe9802 (#43)
  - Migrations: 7 skill intake, 8 test evidence, 9 git remote, 10 skill registry. M3-06 and M4-01 ship marked placeholders; replace them at integration, merging in migration order.
  - Next waves: M3-02 after M3-01; M3-04 then M3-05 after M3-03; M3-07 after M3-06; M4-02 after M3-01 and M4-01. M2-07 waits on OA-3; browser engine adapters wait on OA-14.
  - Launcher and rules: the scratchpad's `launch.py` and `common-rules.txt`, recreated from these notes if the scratchpad is lost.
- 2026-12-10: release 0.2 code and the first release 0.3 wave are integrated, baseline `181807c`: 849 tests, 35 strict specs.
  - Merged: M4-01 1339fdf (#43), M3-01 1f7d7c8 (#40), M2-08a 8e990f0 and M2-08b 30123a9 (#39, change archived), M3-04 181807c (#44). Workers stopped and archived; worktrees kept.
  - Architect fixes in review: M4-01 git option injection through the remote URL (URL allowlist plus `--`); M3-01 symlink to a secret file indexed (target path now checked); M2-08a startup candidates pinned so rebuilds never applied (now seeded); M2-08b every project gated by leadership (now opt-in per project, new requirement); M3-04 approval row written outside the status transaction (now atomic). Each fix has a test that fails without it.
  - In flight (slug: IMPL / REVIEW, base 30123a9 unless noted):
    - M3-02 `m3-02-knowledge-search`: 2414ea4d / ac7a146d (#45); owns `ServeHandler.knowledgeIndex()`
    - M3-07 `m3-07-browser-manager`: f74136a4 / 541c922f (#46); no engine adapter (OA-14)
    - M4-02 `m4-02-project-onboarding`: 8d7f9b73 / f1b8fd12 (#47); unify its index factory with M3-02's at merge
    - M3-05 `m3-05-skill-registry`: d5b3acf2 / b5b8bbb0 (#48), base 181807c, migration 10
  - Merge conflicts recur in `api/api.ts` (kind union, route list, switch cases), `cli/index.ts` and `cli/serve.ts`: concatenate both sides and restore the shared closing lines that git attributes to one side.
  - Release 0.2 acceptance (EXECUTION scenarios 1–4) is owner-run per RELEASE-0.2-RUNBOOK (OA-15).
- 2026-12-10: release 0.3 module wave complete, baseline `4da2faf`: 974 tests, 36 strict specs.
  - Merged: M3-07 365b963 (#46), M4-02 c55c318 (#47), M3-02 3f29c30 (#45), M3-05 5fdc689 (#48). Workers stopped and archived.
  - Architect fixes: M3-07 origin allowlist fails closed on unparseable and opaque URLs; M4-02 imports read only regular files inside the project root; M3-05 activation refuses symlinked components inside the worker-controlled checkout. M3-02 accepted as written; its `knowledgeIndex()` replaced M4-02's private factory at merge.
  - M3-08 (release 0.3 wiring: skill activation at dispatch, `browser.check` with evidence, RELEASE-0.3 runbook): spec merged (4da2faf), worker `m3-08-release-0-3-wiring` IMPL 8ed9b34f / REVIEW 07814c8b (#49).
  - M3-08 integrated 7420b0c (#49): skill refusal at dispatch blocks the task; owner `devweft skill add` surface added; 988 tests, 35 strict specs. Development paused (watchdog paused): no ready task remains.
  - After M3-08: release 0.3 acceptance is owner-run (OA-17); scenario 7's real-engine steps wait on OA-14. Remaining milestones are blocked on owner items: M2-07 (OA-3), browser engine adapters (OA-14), M5 web UI (OA-16), M6 (OA-2, OA-9).

- Integration helper: review the diff, then archive the change in the worktree, fix any `TBD` Purpose or requirement over 500 characters, commit, `git merge --no-ff` into `dev`, and rerun `npm run check` and `openspec validate --all --strict`. Only after that, finish the REVIEW task and close the issue.
- Next ready after review:
  - M1-12 restart reconciliation and wiring of `serve` to the `process` backend, after M1-10 and M1-11;
  - M1-13 release gate, which the owner runs.

## 2026-12-10 — core rule, failover live, waves 4–5 integrated

- **Owner core rule (verbatim):** "I'm asking to complete all the tasks. No need to wait for my (owner) approval. Keep developing continuously. … make sure to use the backups if you hit 5 hours limit." Open owner actions OA-1, OA-2, OA-3, OA-14 (Playwright only) and OA-16 are approved under it (OWNER-ACTIONS). Still excluded: paid spend, history rewrite (OA-5), `main`/ruleset changes (OA-4), paid signing, licence exceptions (owner only, docs/licensing/README.md), and acceptance runs that need the owner's real accounts.
- **Failover (ADR-040) is live:** lease file held by `architect` (92f67aac), epoch 1, acked; git guard installed; `LEASE architect` queue task retired. Backups: `architect-backup` Codex (4a0d0f77), then `architect-backup-cursor` (c9f9f107, Grok Build CLI). Run `lease check` after any interruption. Drill evidence: docs/research/evidence/agent-manager-architect-failover.md.
- **Integrated today** (each reviewed; fixes with tests noted on the issues): M2-09 quota view (#51, 190c718), M6-01 adaptive concurrency (#50, e5d39c0), M3-09 worker supervision (#52, 57e77f0), M1-02 CI + typecheck baseline (#55, ab7741e; workspace-link licence fix), M2-07 Agent Manager backend (#38, 394228c), M3-10 Playwright adapter (#56, 4cd4524; context-level allowlist, service workers and downloads blocked), M5-01 web UI foundation (#57, 89a1fbb), M7-01 plugin host core (#54, 860b439), OPS failover (#59, 79d3ecd + fd3e919). CI is green on dev.
- **M6-03 transparency** (#58) integrated in ee374b4 after one correction: NOTICE files carried from installed packages, partial installs refused, web components counted only when in the Vite build manifest (argparse PSF-2.0 excluded, no exception). `release.ts check` needs `npm ci` and `npm run web:build` first; CI does both and is green.
- **Wave 6** (base 6088065; slug: IMPL / REVIEW / session, issue):
  - M1-15 `m1-15-typecheck-zero`: 3239c6e7 / 35136db1 / 8f1881c9 (#60); type-only fixes, then blocking CI typecheck and `web:test` in CI
  - M7-02 `m7-02-plugin-intake`: 8cbba23e / 27618f41 / 6420bf91 (#61); must disclose that any declared origin means full network
  - M5-02 `m5-02-web-ui-views`: 85f59c47 / afcbad63 / d4b28943 (#62); no CSP weakening for Mermaid
  - M7-03 `m7-03-remote-access`: e9f5430f / 06990731 / a03cde17 (#63). a03cde17 ran out of context after writing the OpenSpec change; continuation session 20a9bdc8 (no claim) reports by message; then ask a03cde17 to finish only, or delete and recreate the REVIEW per ADR-039 §2. The first session (4d58dd39) started on local Ollama Qwen3 4B despite `--model omniroute/coding-free-fallback`; it changed and claimed nothing, was killed and archived, and the respawn runs on the approved route. Check the model line of every new worker.
  - M6-04 `m6-04-learning-support`: 8a4761d3 / 21b40486 / eb4e3d59 (#64)
  - Queued: M5-03 `m5-03-tui`: IMPL 18a42d1f (depends on REVIEW M1-15 35136db1) / REVIEW 131db27c (#65). When M1-15 is merged: create the worktree from dev, spawn the worker with body /tmp scratch `body-m5-03-tui.txt` (also in the IMPL task body) and confirm the model line.
  - After these: specialist integrations, release gates 0.4+.
- **Cursor backup:** the owner updated the CLI to Grok Build (`cursor-agent` now links to `~/.grok/bin/agent-host`). The old session 0c809460 (suspended old binary, and Agent Manager's relaunch tried to `--resume` a chat id the new CLI does not know) was retired; the backup is now `architect-backup-cursor` c9f9f107, idle, model grok-4.7 (high), the new CLI's default (grok-4.6 is also offered). The working/finished flapping was the old CLI and stopped with the update. On 2026-12-11 c9f9f107's agent exited and could not be revived (it had no saved conversation to resume, so every relaunch ended at once); it was retired and replaced by a fresh `architect-backup-cursor` 2cdb5708 (Grok Build 2.0.15, Grok 4.7 high, idle). If this recurs, create a new session with the same name rather than reviving.
- **Wave 6 progress:** merged M1-15 (7e73e3a, #60), M6-04 (1176fbd, #64), M7-03 (45a8fa2, #63; store migration 11), M5-02 (fdaffbf, #62; Mermaid removed, OA-19), M7-02 part A (3d3220a, #61; migration 12, skill/plugin kind isolation). Running: M5-03 TUI (IMPL 18a42d1f / REVIEW 131db27c, session 491283a6, base 7e73e3a, #65); M7-02b plugin API and CLI (IMPL 5adbd8ca / REVIEW e7f319a1, session 2438d593, base 3d3220a, #66).
- **Wave 6 done** except M7-02b: M5-03 TUI merged (21c0c34, #65) after the owner chose to read SPDX `OR` as a choice (ADR-028 amendment, change licence-or-expressions, 2e220ae); TUI tests fixed for CI and install-free runs (9f6f566).
- **Wave 7** (base 9f6f566; launched with scratchpad `launch2.sh`): M6-05 macOS/Windows sandbox + `sandbox-os` CI job (IMPL 9cde1ebc / REVIEW 908f47aa / session 3ca1a2ba, #67); M6-06 SEA packaging (eda8a91b / a04aeaeb / d6874a36, #68); M7-04 specialist integrations (22dc7ca6 / 62019506 / dd722871, #69). Both CI-editing tasks add separate jobs; expect a small ci.yml merge.
- **Wave 7 result (2026-12-10):** all merged and closed: M6-06 (8edfea5), M1-16 (55f545a), M7-04 (1076bf5; shared plugin host fix), M6-05 (5e79a67, then e820b1f with fixes proven on real macOS and Windows CI via PR #72), M7-04b (026ef64; launched as IMPL c34be51e / REVIEW 977183c0 / session 2e15f2f0, #71). Lesson: OS-specific sandbox code is only proven by the `sandbox-os` CI job; run it on a draft PR before merging such changes.
- **Spawning workers:** OpenCode sometimes starts on another model (local Qwen3 4B, Flint 1.1 Free) although its launch config names `omniroute/coding-free-fallback`; OmniRoute answered in milliseconds each time, so the cause is inside OpenCode. Spawn without a prompt, confirm the model line reads "Coding Free Fallback OmniRoute", and only then send the task (scratchpad `safe_spawn.sh` does this, three tries).
- **Merge hot spots:** `cli/serve.ts`, `api/api.ts`, `cli/index.ts`, `config/schema.ts`, `package.json`, `package-lock.json` (take foundation's, then `npm install --package-lock-only --ignore-scripts`), THIRD-PARTY-NOTICES.md (regenerate with `renderNotices(collect(root))`).
- **Next:** typecheck baseline fixes (make the CI typecheck job blocking); CI runs `web:build`/`web:test`; plugin intake (M7, show or refuse full-network plugins: the sandbox has no per-origin filter); web UI slices (Mermaid, diff viewer, approvals UX); learning support; specialist integrations; remote access (ADR-027); release gates 0.4+.

## 2026-12-10 — wave 8 and the end-to-end test

- Integrated: M8-01 L2 sealed (#73, PR #77), M8-02 Windows ACLs (#74, PR #78), M8-03 web plugins (#75), M8-04 projects and serve wiring (#76), M8-05 runbook path fixes and the relaunch-loop fix (#79), M8-06 real agent under home at L1 (#80, PR #81). Baseline `dev` after M8-06: 1610 tests pass, 35 strict specs, CI green.
- End-to-end evidence: a fresh scratch `DEVWEFT_HOME` and repository, a reviewed overlay for `local/fake-runner`, a fake `opencode` that drives the per-attempt MCP server; the real `opencode` v2.4.4 starts in DevWeft's L1 sandbox with `~/.ssh` hidden and its config read-only.
- Queue empty. Next: owner feedback from [MANUAL-TEST-GUIDE](MANUAL-TEST-GUIDE.md); owner acceptance runs OA-11/15/17 and #29.

## 2026-12-11 — wave 9: guided setup and premium UX (ADR-041)

- Owner approved the plan and decisions 1–6 ([ADR-041](../decisions/ADR-041-GUIDED-SETUP-AND-PREMIUM-UX.md)); shared contracts in [UX-API-CONTRACTS](../architecture/UX-API-CONTRACTS.md). The owner wants continuous, parallel development.
- In flight (one worker each): M9-01 web foundation (#83), M9-02 key vault (#84), M9-03 discovery, connection test, dashboard, command help (#85), M9-04 roles (#86), M9-06 terminal mission control (#87).
- Next: M9-05 recipes and confirmed overlay writes once M9-04 is merged (objective written by the architect). Then wave 10 UI screens on the M9-01 shell, one per backend as it lands: Providers hub and setup wizard (M9-03, M9-05), Vault (M9-02), Roles designer (M9-04), Recipes gallery (M9-05). Then wave 11: learning panels, task templates, accessibility audit, README screenshots and a "first 10 minutes" guide.
- Review focus: M9-02 is security-critical (secrets never returned, logged or on argv); M9-01 must keep the strict CSP and the licence gate; every UI change needs screenshots at phone and desktop sizes.

## 2026-12-11 — epoch 5: Cursor activation delivery fix

- Watchdog transferred leadership to `architect-backup-cursor` (`2cdb5708`) at epoch 5. Activation message id 234 stayed in `session_inbox` with `delivered_at=0` until ack timeout → `no-architect`.
- **Root cause:** Agent Manager 0.50.0 `send` delivers only when the pane matches the tool's baked-in rest marker. Cursor's `input_placeholder` expects `Plan, search, build anything` | `Add a follow-up`, but Grok Build Unified CLI (`cursor-agent` → `[unified]`) shows a different composer (e.g. empty prompt / "Build anything"). Codex: 25/25 inbox delivered; Cursor: 0/1. No AM upgrade or install was performed.
- **Fix (watchdog only):** `am_deliver` routes `tool=cursor` through `agent-manager type` launched via `systemd-run --user` (AM accepts `type` only from a caller outside every managed pane; local un-nested terminals are refused). Codex and others keep queued `send`. `lease ack` / `check` recover `no-architect`+`ack-timeout` when the holder has already acked the epoch.
- **Validation:** 61/61 `test_devweft_watchdog` pass; live `am_type` via systemd-run typed into an idle OpenCode session; lease epoch 5 active (`lease check` → `5`); watchdog restarted on pid with the new code; systemd `devweft-watchdog-health.timer` unchanged.
- Holder: `2cdb5708` / `architect-backup-cursor`, state `active`, acked epoch 5.

## 2026-12-11 — epoch 4 review claim

- Codex standby acknowledged lease epoch 4 after the primary hit quota. Agent Manager still shows the primary session (92f67aac) running with status `errored` and holding REVIEW M10-06 (`f7f40df3`).
- Recovery is blocked on the original claim holder releasing the task with `agent-manager task release f7f40df3`. Release only relinquishes the claim. The returning architect must pass `lease check` before reviewing, approving or integrating.
- **Recovery 2/2 (2026-12-11):** watchdog reported `worker-failed` on `92f67aac` holding `f7f40df3`. `revive_session` refused (still running). Outside-AM `type` delivered the release instruction again; screen still shows weekly limit until Dec 13 15:00 Asia/Dhaka. Escalated to [OA-20](OWNER-ACTIONS.md); no further revive/replace loops. Other M10 reviews continue under the epoch-5 holder.
- M10-06 strict validation passed. The Linux host sandbox suite passed 48 tests with 16 skips, and the targeted execution paths, Seatbelt and doctor suites passed. The review remains open until the claim is released.

### M10-02 review checkpoint

- Strict OpenSpec validation, diff whitespace check and 13 targeted EGM tests passed in the worker worktree.
- Correction required before approval: `startPendingEgmReviews` only examines draft and ready tasks and skips an existing started event. A controller restart after the automatic review blocks the task can strand it in `blocked` with no review process. A restart after recording a clean result but before clearing the hold can strand it as well. Reconcile interrupted EGM holds on startup and cover both windows with regression tests. Preserve a completed blocker hold for human acknowledgement.
- Verify the durable deduplication is scoped to an automatic review's ready generation. The current event check skips on any latest finished review for that task, including a manual review, without checking the trigger or generation.

### Wave 10 correction dispatch

- M10-02: correction session `4e56d85e` launched in the saved worktree. Its model line confirmed Coding Free Fallback OmniRoute before dispatch. It will cover restart reconciliation, blocker acknowledgement and automatic review deduplication with regression tests.
- M10-03 (#94): requested correction for wizard navigation to earlier steps and stale recipe responses. M10-04 (#95): requested correction for stale recipe responses, duplicate Apply, and task navigation bypassing the unsaved roles guard. M10-05 (#96): requested correction for the dashboard task-state link dropping its filter. All three review claims were released pending corrections. Independent web suites and strict specs passed before correction. The combined changes still need integration checks because they edit shared web files.
- M10-06: queued a release-only request to the primary. Agent Manager refused revive because the primary process is still running. The original review claim remains the blocker.

## 2026-12-11 — M10-05 integrated (epoch 5)

- REVIEW `87782fe9` finished by `2cdb5708`. Merged `task/m10-05-live-dashboard-vault-ui` → `dev` as `4c3f3c5`. OpenSpec archived `2026-12-11-m10-05-live-dashboard-vault-ui`. GitHub #96 closed via `gh` (completed).
- Gates: `npm run web:test` 187/187; `npm run check` 1917 pass / 0 fail / 26 skipped; `openspec validate --all --strict` 40/40.
- Correction covered: board "view in Tasks" seeds Tasks filter via `tasksStateRequest` / `normalizeStateFilter` / remount key.
- Next: M10-02 in-flight reconcile correction; rebase M10-03/04 onto foundation; M10-06 still OA-20.

## 2026-12-11 — M10-02/03/04 integrated (epoch 5)

- Holder `2cdb5708` finished REVIEW `63afd23a` (M10-03), `d1476151` (M10-04), `d3e97bc4` (M10-02). Issues #94, #95, #93 closed via `gh`.
- Merges on `dev`: M10-03 `c2c1b81`, M10-04 `f9f14a1`, M10-02 `62e67db` (tip). Archives: `2026-12-11-m10-03-setup-wizard`, `2026-12-11-m10-04-roles-recipes-ui`, `2026-12-11-m10-02-egm-review-step`.
- M10-02 correction 2: `egmReviewsInFlight` is `Map<taskId, Set<promise>>`; `startPendingEgmReviews` skips live in-process runs; tick keeps the started mark while the run is live; gated sandbox regression in `serve-egm-review.test.ts`. Independent verify PASS (`7715670f`).
- Gates after M10-02: `npm run check` 1945 pass / 0 fail / 26 skipped; `openspec validate --all --strict` 41/41; EGM suites 18/18. After M10-04: `web:test` 271/271.
- Watchdog Cursor delivery already on foundation as `9541302`.
- Remaining Wave 10: only REVIEW M10-06 (`f7f40df3`) — OA-20; primary `92f67aac` must release. No further revive/replace.
- **Watchdog ESCALATE (`f7f40df3`) 2026-12-11:** recovery 2/2 already exhausted; lease holder acknowledged, did not revive/replace, confirmed OA-20. Independent queue empty (0 ready / 0 pending).

## 2026-12-11 — Continuous mandate + skill enforcement (epoch 5)

- Owner standing mandate: continuous autonomous roadmap completion while lease held; routine commit/push/continue authorised; empty queue is not a stop.
- Next product wave after Wave 10 remainder (M10-06 / OA-20): **Wave 11** — learning panels (learning-support UI), task templates, accessibility audit (WCAG 2.2 AA), README screenshots, “first 10 minutes” guide (ADR-041 delivery note).
- **Wave 11 (2026-12-11):** M11-03 merged into `dev` (#100). M11-01 continuing under `9b7b72d5` [recovery after context limit]. M11-02 OpenSpec `m11-02-web-a11y` queued behind M11-01 REVIEW. M10-06 still OA-20. Lease epoch 5 = `2cdb5708`.

## 2026-12-11 — Skill compatibility and usage enforcement (epoch 5)

- Owner verified Unified CLI 2.0.15 (`grok inspect`: 808 skills, 134 agents, 27 plugins, 19 hooks). Targeted OpenCode probes (not full catalogue load):
  - `probe-openspec-graphify` (`b9f8f0fe`): OpenSpec 1.16.1 + 6×3 project skills PASS; Graphify 0.9.120 query PASS; `origin/main` worktrees lack both — always base workers on `dev`.
  - `probe-egm-te` (`3f7e1e36`): TE/EGM project-enabled (ADR-042); Unified CLI “disabled” = missing user `enabledPlugins`. Keep project scope. Do not double-enable TE. OA-21 for optional Grok enablement.
  - `probe-named-skills` (`eb46568a`): Superpowers needs-review; Caveman rejected-duplicate/hook-blocked; Ponytail skills compatible (hooks not auto-enabled); ECC needs-review; GateGuard/Headroom hook-blocked; Playwright discovered (broken magpie symlinks).
- Docs updated: [SKILLS.md](../technology-register/SKILLS.md), [AGENTS.md](../../AGENTS.md) (mandatory `skills:`), [WORKER-PROCEDURE](WORKER-PROCEDURE.md) (`Skills applied:`), [OWNER-ACTIONS](OWNER-ACTIONS.md) OA-21, PROJECT-STATUS, SESSION-HANDOVER §5. Evidence under [skill-compat-2026-12-11](../research/evidence/skill-compat-2026-12-11/).
- Continuing rule for every architect/worker: task-specific skill selection only; Graphify before exploration; OpenSpec for applicable changes; report applied skills with evidence; no duplicate installs / paid services / unreviewed hooks.

## 2026-12-11 — M11-02 a11y merged (#99)

- Reviewed worker `ff44212c` IMPL `d8ff4479`: audit checklist, F1–F7 AA remediations, `a11y-m11-02.test.ts`, living `web-ui` sync (split premium audit requirement).
- Merged `task/m11-02-web-a11y` → `dev` (`b63ea17`). Killed+archived worker. REVIEW `1cb4d702` finished.
- Next: M11-04 task templates (Wave 11 remainder). M10-06 still OA-20. Lease epoch 5 = `2cdb5708`.

## 2026-12-11 — M11-04 task templates proposed (#101)

- OpenSpec `m11-04-task-templates` validated and committed (`234bf3c`).
- IMPL `7e064901` / worker `50674dc9` (`impl-m11-04-templates`) in worktree `m11-04-task-templates`; REVIEW `96c61eba`.
- M10-06 still OA-20. Lease epoch 5 = `2cdb5708`.

## 2026-12-11 — M11-04 merged; Wave 11 complete; ESCALATE re-ack (#101)

- Reviewed worker `50674dc9`: catalogue/API/CLI/web New-task; archive `2026-12-11-m11-04-task-templates`; living `task-templates` Purpose fixed; merge `2dd29a4` / feat `7dd6f5b`; pushed `71cbef6`; #101 closed via `gh`; worker kill→archive. REVIEW `96c61eba` finished.
- **Watchdog ESCALATE (`f7f40df3`) re-acked ~22:19 Asia/Dhaka:** recovery 2/2 exhausted; OA-20 already filed; no revive/replace; do not kill primary `92f67aac`. Continue independent work.
- **Wave 12 next:** setup deep-link (TE empty state → Setup > Agent plugins step) + skip-link a11y (deferred from M11-02 checklist). M10-06 still OA-20. Lease epoch 5 = `2cdb5708`.

## 2026-12-11 — Codex takes epoch 6

- Cursor repaired cooperative handover in `294d899` and transferred the lease to Codex. Codex verified and acknowledged epoch 6. The live handover and all 66 watchdog unittest cases passed.
- Codex claimed REVIEW M12-01 (`a385d94d`), inspected the Setup deep-link and main-landmark skip-link diff against the delta spec, and reran strict change validation, the diff whitespace check and all 314 web tests. Those checks passed. The watchdog flagged the open claim at 22:54 Asia/Dhaka. Codex released it back to pending while integration awaits authorization. Preserve the worker and its saved diff.
- Automatic priority handback, quota recovery and native Grok migration remain open. M10-06 remains blocked by OA-20.

## Continuous product completion

At each handover, verify the authoritative lease and carry forward the completion matrix in ROADMAP.md. Preserve worker worktrees and tests, distinguish actual execution from CI and fixture evidence, and continue the next independent eligible task. Final evaluation covers the installed application, branding, public website, documentation and release gates.

## 2026-12-11 — M12-01 integration and priority-recovery dispatch

- Integrated M12-01 as `9b0d826`. Web tests 314/314, core check 1963 passed and 26 skipped, strict OpenSpec 44/44 with the new proposal. Typecheck found an inherited M11-04 test nullability issue. Added an explicit assertion, then reran all seven template tests, typecheck and the web build successfully.
- Priority recovery OpenSpec validated. IMPL `799a1974`, REVIEW `87d2aa81`, worker `1930bffd` on verified Coding Free Fallback OmniRoute in the dedicated worktree. Native Grok migration remains separate. See the ROADMAP.md completion matrix for the application, installation, brand and website acceptance gates.

## 2026-12-12 — Non-blocking scheduling

Apply the worker question rules and bounded-wait checklist from AGENTS.md and WORKER-PROCEDURE. Preserve owner decisions and task dependencies in OWNER-ACTIONS. The watchdog implementation is specified in `ops-nonblocking-development` and follows priority recovery for shared Python files. Keep independent review, product evidence and design work moving in parallel.

### Web project registration review

M12 web project registration IMPL `ec10ab34` is done and the reviewed diff remains saved in its worktree. Codex reran strict validation, diff whitespace check and focused tests (49 passed, 1 skipped). Worker reported a disposable Chromium/controller run: registration selected the returned ID, while duplicate refusal preserved the current project and form fields. Reproduction script: `/tmp/opencode/m12-reg-e2e.mjs`. REVIEW `1e8fd3dd` returned to pending until integration.

### Native Grok staged after priority recovery

Priority recovery integrated at `3e23d55` after 131 tests and 47 integrated strict OpenSpec checks. The architect added the expired-acknowledgement regression and resolved a handover documentation conflict by preserving both checkpoints.

Agent Manager rejected native resume of the existing Unified CLI conversation, although Grok local search and export both found it. A private mode-0600 export was verified outside the repository. The staged native Grok session `f1c1843a` is outside the roster, observed working then finished, and answered automatic message 315 with lease check exit 3. Cursor `2cdb5708` and the classified historical inbox are preserved. Native watchdog compatibility worker `70351c28`, IMPL `c447ec15`, REVIEW `07dcbd0a`. Verify compatible history continuity and watchdog eligibility before retiring Cursor. Do not replay historical commands.

### Codex native allocation

Codex CLI 0.177.1 confirmed ChatGPT authentication and listed Sol, Luna, Terra and GPT-6.2 Astra through native model listing. GPT-6.3 Astra was absent. Project defaults and five named roles live under `.codex/`. Use the lowest sufficient reviewed role, check model eligibility and allowance if needed, and keep OpenCode on its existing free route. Preserve the active architect thread and verify lease identity after any interruption. No paid fallback or automatic session restart. Usage windows are operational context and no efficiency percentage has been measured.

The native JSON smoke turn loaded `devweft-analyst` in a separate validation thread. Persisted turn metadata confirmed Sol low in the parent and Luna low in the child, with no spawn override. No routine benchmark was run. The native app-server account rate-limit read succeeded without consuming reset credits.

Native Grok watchdog compatibility passed independent review checks (139 unittest cases, strict change validation and whitespace check). The review is pending until integration and live configuration verification. Agent Manager's public CLI exposes no attach or history-import operation for an existing unmanaged conversation. The native scan failed on the existing Cursor conversation ID even though Grok could export it. Keep the original session in place while resolving this continuity gap.

### Runtime continuation release blocker

Existing development notifications mark findings on queue acceptance and do not track actual message delivery for continuation. Agent Manager end-of-turn stops the current conversation turn. It does not establish that the project roadmap is complete. Keep this distinction in the runtime continuation instruction.

Non-blocking runtime IMPL `f11d6790` is claimed by `a2c2bbfe` against baseline `568e91c`. Require deterministic delivery and restart regressions and a controlled actual turn-end wake-up before deployment. Web registration integrated at `c79e567` with 50 focused web tests green. Web review slice delegated separately as `af993f8a`; TUI slice remains ready, with combined review `5756e10b`. Grok watchdog compatibility integrated at `568e91c` with 139 tests green. The roster cutover remains gated on conversation continuity.

### Worker lifecycle reconciliation

- Capability audit `677e97d1` completed without edits. Source review identified controller-backed local review and integration gaps, missing web project registration, TUI setup and web settings/doctor gaps. Its first two findings produced `m12-review-workflow` and the integrated `m12-web-project-registration`. Later slices remain tracked in the roadmap.
- Recovery implementation `1930bffd` and registration `30e94ebf` have clean worktrees, closed reviews and integrated commits `711f72d` and `27477bf`. The audit worker `c5346f67` has a clean worktree and completed task.
- Native Grok worker `70351c28` finished its reviewed compatibility slice at `95b73cd`; remaining live cutover is architect-owned. M10-06 worker `c5ba1b22` has a preserved diff and can be stopped while OA-20 holds the review. The TUI review slice remains saved for the combined web/TUI review. Active runtime and web workers stay in place.

## 2026-12-12 — Epoch 7 Cursor architect (Codex quota)

- Lease epoch **7**, holder `2cdb5708` (`architect-backup-cursor`), acked after watchdog activation. Prior Codex holder `4a0d0f77` quota-unavailable. Primary `92f67aac` remains errored; handback sticky — reach a safe checkpoint only when asked and primary is available.
- Integrated non-blocking supervision (`ops-nonblocking-development`) at `a7d1bd8`: 162 unittest OK; living `development-architect-lease` updated; archive `2026-12-12-ops-nonblocking-development`.
- REVIEW native Grok (`07dcbd0a`) and REVIEW M12 local review workflow (`5756e10b`) finished. Watchdog idle-claim notice for `5756e10b` was stale — task already `done` in Agent Manager (reconfirmed 2026-12-12 when watchdog repeated the notice).
- Integrated #103 (`m12-tui-setup-web-settings-doctor`) at `6c2d072` / merge `e406ac8`; REVIEW `0910bce9` finishing; worker `db9a9317` kill→archive after close.
- **Watchdog idle-claim `67dd10fc` (#104) ~14:26 Asia/Dhaka:** stale — already `[done]`; no finish/release/correct (§4). Same pattern as `5756e10b`.
- Next: ready=0 aside OA-20 after #107 and Grok cutover. Continuous mandate at owner-only stop. Owner-gated: OA-20 (M10-06), #29 / OA-11/15/17, website publish; optional OA-21.
- **Watchdog ESCALATE (`f7f40df3`) 2026-12-12 ~13:50 Asia/Dhaka:** recovery 2/2 exhausted; re-acked OA-20 under epoch 7 holder `2cdb5708`. Did **not** revive/replace primary `92f67aac` (WORKER-PROCEDURE §6 + OA-20).
- **#104 integrated:** retire coming-next fixtures `530ac29` / merge `b4f0b4c`; living web-ui length fix `02be958`; archive `2026-12-12-m12-retire-coming-next-fixtures`; issue closed; worker `845cb368` kill→archive. Gates: web:test 356/356; openspec 44/44.
- **#105 integrated:** lazy Ink via `tui/pure.ts` `a23c2ce` / merge `a8d5a6a`; archive `2026-12-12-m12-cli-tui-lazy-ink`; issue closed; worker `18a3fcb8` kill→archive. Restores ADR-020 after #103 barrel import broke about scratch tests. Gates: about 7/7; focused 28/28; openspec 44/44; boundaries ok.
- **ESCALATE `f7f40df3` re-acked ~14:09 Asia/Dhaka:** OA-20 only; no revive/replace (WORKER-PROCEDURE §6). Primary still weekly-limited until Dec 13 15:00 Asia/Dhaka.
- **#106 integrated:** M13 website/brand `2dc7dfc` / merge; archive `2026-12-12-m13-website-brand`; living `website` spec; ADR-029 amended for optional `packages/website`; SEA fence via `WEBSITE_WORKSPACE_REL_PATH`; free-host `packages/website/docs/DEPLOY.md`. Gates: website 10/10; openspec 45/45; check 1987/26 skip. #106 closed; worker `11fe48d1` kill→archive.
- **ESCALATE `f7f40df3` re-acked ~14:22 Asia/Dhaka:** OA-20 only; no revive/replace (WORKER-PROCEDURE §6). Ready queue empty aside OA-20.
- **#107 integrated:** M13b website CI + OG `5854090` / merge `f603d41`; archive `2026-12-12-m13-website-ci-og-metadata`; living `website` updated; ROADMAP website evidence row refreshed. Gates: website:test 12/12; openspec 45/45.
- **ESCALATE `f7f40df3` re-acked ~14:27 Asia/Dhaka:** OA-20 only; no revive/replace (WORKER-PROCEDURE §6). Did not call `revive_session` on `92f67aac`.
- **Safe checkpoint ~14:28 Asia/Dhaka:** integration worktree cleaned via docs checkpoint commit; all Cursor-held REVIEW claims already `[done]`; OA-20 claim left with primary; workers/worktrees preserved; no new task; no `lease handover`.

### M12 local review workflow integrated

TUI (`54ac51c` → merge `cb17435`) and web (`b3f61cd` → merge `b7d001d`) expose confirm-then-send local review/integrate via `/v1/tasks/:id/commands`. Protected approve-merge remains fenced. OpenSpec archived `2026-12-12-m12-review-workflow`. REVIEW `5756e10b` **finished**.

### Native Grok REVIEW closed; cutover still open

REVIEW `07dcbd0a` finished after re-running the 8 grok/tertiary watchdog tests on foundation (`568e91c`/`95b73cd` already merged). Living change `ops-am-grok-status-delivery` keeps tasks 1.2–1.4 open: confirm resume/entitlement, apply roster cutover, then archive Cursor only after verified delivery. Do not retire `2cdb5708` while it holds epoch 7. Probe `439adb6c` and staged `architect-backup-grok` `f1c1843a` remain for cutover verification.

### M12 TUI setup + web Settings/doctor integrated (#103)

`GET /v1/doctor` (DoctorSeam over `Platform.doctor()`, live serve roots), web Settings live section (`settings-view.tsx` / `settings.ts`; no settings mutation controls), `devweft tui --setup` + palette Setup walk via `wizardStepsToTuiState` (404 → available after update; no secrets). OpenSpec archived `2026-12-12-m12-tui-setup-web-settings-doctor`. Architect recheck: doctor 5/5, settings 11/11, TUI focused 43/43, web 347/347, `openspec validate --all --strict` 44/44. Merge `e406ac8`.

