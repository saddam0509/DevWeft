# M10-06 integrate plan — for when OA-20 releases (architect executes)

Companion to [FINDINGS.md](./FINDINGS.md). This plan is **not** a REVIEW
and must not be executed as a substitute for one. The REVIEW claim
`f7f40df3` is held by Claude session `92f67aac` (OA-20, errored/quota,
resets Dec 13 15:00 Asia/Dhaka). **Do not release, force-release, or
finish `f7f40df3` from any other session.** Integration starts only when
the claim owner releases it (or the owner/operator directs a transfer
through legitimate channels) and the lease-holding architect picks it up.

Executor: lease-holding lead architect only. Worker `c5ba1b22` stays
preserved (`running`, idle) until step 9.

## Preconditions (check first, in order)

1. **Lease check:** `python3 scripts/ops/devweft_watchdog.py lease check`
   — confirm you are the lease holder before any authoritative action.
2. **Claim state:** `f7f40df3` released by its owner `92f67aac` and
   re-claimed/finished under the REVIEW process — or OA-20 explicitly
   resolved by the operator. If still held by `92f67aac`: **stop**;
   preserve worker/worktree and continue independent work (FINDINGS §8.6).
3. **Foundation target unambiguous:** reconcile local `docs/foundation`
   (`45a37ba`) with `origin/docs/foundation` (`ccc1da3`) — push the 1
   local commit (never force) or merge against origin explicitly.
   Record which ref is the merge target before merging.

## Steps

### 1. Verify nothing has moved since this reconcile

```bash
# worker worktree
git -C /home/sadi/Projects/DevWeft-worktrees/m10-06-protected-exec-paths status --porcelain=v1 -b
git -C /home/sadi/Projects/DevWeft-worktrees/m10-06-protected-exec-paths rev-parse HEAD origin/task/m10-06-protected-exec-paths
```

Expected: branch `task/m10-06-protected-exec-paths`, HEAD `7250371…`
locally and on origin, sole dirty file
`packages/devweft/src/sandbox/sandbox.test.ts` (+53). If HEAD or the
remote moved, re-read FINDINGS §§3–5 before proceeding — the evidence
below is anchored to `7250371`.

### 2. Preserve, then commit the uncommitted macOS test

Do **not** wipe/reset the worktree. Commit exactly the one dirty file,
in the worker worktree (preferably by waking `c5ba1b22` with a
self-contained instruction to commit its own test; if the architect
commits directly, use a normal commit — never amend the worker's
history silently):

```bash
git -C /home/sadi/Projects/DevWeft-worktrees/m10-06-protected-exec-paths \
  add packages/devweft/src/sandbox/sandbox.test.ts
git -C /home/sadi/Projects/DevWeft-worktrees/m10-06-protected-exec-paths \
  commit -m "M10-06: guarded real-macOS Seatbelt test for protected bin (#92)"
```

Suggested message body: note test-only, mirrors Linux L1 proof, skips
off-darwin. Push (never force) to
`origin/task/m10-06-protected-exec-paths` only when ready for the CI read
in step 4. Until pushed, PR #97 still points at `7250371` and its green
macOS job says nothing about the new test.

### 3. Architect REVIEW of the actual diff (gate — do not skip)

Review the committed diff `38aa1c0..HEAD` (now including the new test
commit) against the OpenSpec change `m10-06-protected-exec-paths`
(proposal/design/specs/tasks) and ADR-022/023/042. Minimum review
checks beyond re-reading FINDINGS §7:

- Resolver invariant: `resolveAgentProtectedPaths` returns only
  existing, strictly-inside-writable paths; absent/outside/home-covering
  ⇒ nothing; never creates. (Committed tests cover; verify code, not
  just tests.)
- Bubblewrap ordering: every protected `--ro-bind` after **all**
  writable binds (ordinary + `agent*` L1-only + L2) — argv tests exist;
  confirm no later rule in `bwrapArgv` re-exposes the path.
- Seatbelt ordering: trailing `(deny file-write* (subpath …))` after
  write allowances at L1 **and** L2; read/exec/map grants present;
  darwin cwd/`realpathSync` resolution applied to protected paths too.
- Windows labelling: L0 detail/doctor say "advisory"; no text anywhere
  claims native-Windows confinement.
- Guard test (D6) walks **every currently shipped definition** on the
  merged tree (foundation has moved 372 files since the base — confirm
  no new agent definition slipped past the walk; FINDINGS §8.3).
- Doctor: text + JSON `protected` fields, absent ⇒ silent.

A passing `openspec validate` or worker report is not approval — review
the diff itself and rerun checks (repo operating model).

### 4. Get the macOS live proof (the whole point of step 2)

After pushing the test commit, wait for PR #97 CI on the **new** head
SHA and read the `sandbox-os (macos-latest)` job log specifically for:

```
macOS L1 Seatbelt: protected bin inside a writable cache refuses writes, log stays writable
```

Required outcomes before merge:

- Test **ran** (not skipped) on macos-latest: `RegExp`/skip reasons
  would show `macOS only` (wrong host) or a sandbox-unavailable reason
  (`hostSandboxSkip('L1')`) — a skip here is **not** proof; investigate
  the runner's Seatbelt availability rather than merging on a skip.
- Assertions held live under `sandbox-exec`: `touch`/overwrite refused,
  log write succeeded, host `rg` unchanged, no `new-evil` file.
- Also confirm `sandbox-os (windows-latest)`, `check`, `typecheck`,
  `sea` all pass on the new SHA (they passed on `7250371`; the new
  commit is test-only but CI must be re-read, not assumed).

If the macOS test fails on the runner: **stop integration**, send the
failure (job URL + log excerpt) to worker `c5ba1b22` (still preserved)
for correction, or fix under REVIEW corrections. Do not weaken the
test to pass; do not merge claiming macOS proof from Linux runs.

### 5. Merge into `docs/foundation`

Only after steps 3–4 pass:

- Dry-run first on the integrating checkout:
  `git merge-tree --write-tree docs/foundation task/m10-06-protected-exec-paths`
  (clean at reconcile time, exit 0; re-verify — silence is not proof).
- Merge `task/m10-06-protected-exec-paths` into `docs/foundation`
  (local merge-based integration per repo policy, or GitHub merge of
  PR #97 after marking it ready — pick one route and record it; do not
  do both). Never force-push. If using PR #97: un-draft, wait for
  `mergeable` to compute clean, merge, then close with a pointer.
- Push `docs/foundation` (never force) after step 6 validation.

### 6. Validate the merged tree (never skip)

On the merged foundation checkout:

```bash
npx tsc --noEmit -p .                 # expect 0 errors
npm run lint                          # expect clean
npm run check                         # expect green (also CI=true if cheap)
node --test packages/devweft/src/sandbox/sandbox.test.ts
node --test packages/devweft/src/execution/l1-paths.test.ts \
          packages/devweft/src/sandbox/seatbelt.test.ts \
          packages/devweft/src/cli/doctor.test.ts
openspec validate m10-06-protected-exec-paths --strict   # before archive
```

Record results **separately** as local-Linux vs. CI-macOS/Windows.
Local Linux expects: sandbox suite 65 tests (64 + none new) with the
macOS protected-bin test **skipped (# macOS only)** — skipped is correct
locally and is **not** macOS proof; the macOS proof is the step-4 CI log
read. Any local failure stops the push.

### 7. Archive the OpenSpec change and sync living specs

Per ADR-036: `/opsx:archive` (or the repo's archive procedure) for
`m10-06-protected-exec-paths` only after merge + validation, then:

```bash
openspec validate --all --strict      # must be clean
```

Tick task 5.4 in the archived `tasks.md` as the final step of archival
(leave it unticked until then). Confirm living spec
`openspec/specs/worker-sandbox/spec.md` gained the protected-paths
requirements via archival — do not hand-edit it directly before archival.

### 8. Close out tracking

- GitHub #92: close with a comment citing the integrating commit(s),
  PR #97 disposition, and the macOS CI evidence (job URL + SHA). Do not
  close #92 before steps 4–6 evidence exists.
- AM task `f7f40df3` (REVIEW): finish **only** through the normal REVIEW
  completion path by its holder/owner after integration — this reconcile
  task (`18b40109`) must not finish it.
- OA-20 in `docs/operations/OWNER-ACTIONS.md`: update to resolved with
  date and evidence links (release mechanism + integrating commits).
- Update `PROJECT-STATUS.md` / `SESSION-HANDOVER.md` with actual
  integrated state, CI-vs-local evidence split, and remaining gaps
  (Windows advisory-only, by design).

### 9. Worker cleanup — last, and only after integration is verified

1. Confirm the worker worktree is clean and its HEAD is an ancestor of
   `docs/foundation` (test commit included).
2. Only then: `kill` session `c5ba1b22`, then `archive` it (kill first —
   archive alone leaves the process running). Never delete the worktree
   before step 1 is confirmed; the uncommitted test must survive until
   it is committed and merged.
3. Remove/retire the `m10-06-reconcile` evidence worktree per normal
   process once FINDINGS/INTEGRATE-PLAN are integrated or superseded.

## Stop conditions (abort integration, preserve everything)

- `f7f40df3` still held by `92f67aac` / OA-20 unresolved → stop at
  Preconditions; keep `c5ba1b22` idle-preserved.
- Lease check fails or you are not the holder → stop; escalate via watchdog.
- macOS CI (step 4) skips or fails the protected-bin test → stop; route
  to worker for correction; do not merge on Linux-only evidence.
- Merged-tree validation (step 6) red → do not push foundation; correct
  under REVIEW and re-validate.
- Any need to discard the worker's uncommitted test, force-push, or edit
  living specs by hand → stop and escalate instead.

## Evidence pointers

- FINDINGS: [FINDINGS.md](./FINDINGS.md) (git state, PR #97 + CI at
  `7250371`, uncommitted-diff review, local Linux runs, gaps).
- PR: https://github.com/saddam0509/DevWeft/pull/97 · Issue:
  https://github.com/saddam0509/DevWeft/issues/92
- OA-20: `docs/operations/OWNER-ACTIONS.md` row OA-20.
- OpenSpec change (worker worktree, live until step 7):
  `openspec/changes/m10-06-protected-exec-paths/`.
