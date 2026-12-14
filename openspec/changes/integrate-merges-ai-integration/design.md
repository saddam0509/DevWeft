# Design: integrate merges into ai/integration

## Context

`controller.integrate` (controller.ts:760) is a bare `reviewed →
integrated` transition. Evidence F3 shows the source repo's
`ai/integration` never moves and the work commit lives only in the task
checkout — in BOTH senses of "stale": integrating only flipped a
status, AND the source repo's `task/<id>` ref still points at the
branch base because the work commit exists only in the per-task
checkout (`checkoutPathFor(projectId, taskId)`). The living
`task-lifecycle` spec already requires real integration; this change
supplies the missing mechanics. Review R-N15 found two blockers in
the first implementation (B1 stale source ref, B2 clean checked-out
`ai/integration`), fixed below and in the task list.

## Decision: git plumbing, not a worktree

The merge runs entirely with plumbing in the project's source
repository (`git merge-tree --write-tree`, `git commit-tree`,
`git update-ref`), never checking out anything:

- **No working-tree involvement.** Plumbing reads only commits/trees
  and moves one ref, so the user's checked-out branch and uncommitted
  changes cannot be disturbed — the task's "dirty source repository"
  refusal becomes structural. A worktree would still need a checkout
  of `ai/integration` (blocked when it is already checked out) plus
  cleanup; plumbing needs neither.
- **Conflict is free.** `merge-tree --write-tree` never writes a real
  merge state: on conflict it exits non-zero and lists the conflicting
  paths, `ai/integration` untouched, nothing to abort.
- **Atomic ref move.** `update-ref` with the old value as the expected
  current value makes the merge commit appear (or not) in one step; a
  concurrent move refuses instead of clobbering.

`--no-ff` semantics: when the task tip is not already an ancestor of
`ai/integration`, the merge commit has both parents
(`commit-tree -p <integrationTip> -p <taskTip>`). When it already is
an ancestor, the tip itself is the merge result (idempotent re-run).

Behaviour verified on git 2.53 in scratch repos (clean merge, real
content conflict listing the path, ancestor case, fetch-from-checkout
with a stale source ref, `worktree list --porcelain` for a bare repo
and linked worktrees). Real-git tests use the actual DevWeft layout:
the source repo plus per-task `--shared` checkouts cloned from it, so
task work lives only in the checkout and source refs stay at base.

## Ports and wiring

- New `integrateTaskBranch` in `checkout/merge.ts` (checkout/index.ts
  re-export; the checkout module already owns host git): hardened
  argv/env, `GitRunner`-injectable, validates branch names, refuses a
  dirty tree when HEAD is `ai/integration` with uncommitted changes,
  creates `ai/integration` from the target branch when missing.
  Result: `merged {sha, created} | conflict {paths} | refusing {message}`
  so the controller records honest events (recoverable refusals, not
  exceptions).
- **Task tip from the checkout, never the source ref (review B1, F3's
  root cause).** The source repo's `task/<id>` ref stays at the branch
  base while the work commit lives only in the per-task checkout, so
  resolving `refs/heads/<taskBranch>` in the source repo silently
  "merges" the base — and the ancestor short-circuit would then
  false-report success against the old `ai/integration` tip. The tip
  is therefore fetched from the checkout
  (`fetch --no-tags <checkoutPath> refs/heads/<branch>`, hardened
  argv, `FETCH_HEAD` only — no source ref moves) and `merged` is
  reported only when `ai/integration` actually contains that fetched
  tip. The path is validated before fetch (real directory, never a
  symlink, no `..` segments or option-like prefixes; R-M03 shape).
  Missing or invalid checkout refuses; there is no fallback to the
  stale source ref. The idempotent short-circuit runs only after
  this fetch.
- **Checked-out `ai/integration` always refuses (review B2).**
  `update-ref` moves the branch under any user viewing it, dirty or
  clean, so their worktree would silently look reverted or dirty.
  Integration refuses whenever `refs/heads/ai/integration` is
  checked out in any worktree (`worktree list --porcelain`: main
  tree, a linked worktree, or a task checkout's own tree), with a
  message telling the user to switch that worktree to another branch
  first. This subsumes the earlier dirty-tree-on-`ai/integration`
  refusal.
- `ControllerOptions.integration` seam (mirrors `leakGuard`): serve
  resolves `{repositoryPath, targetBranch}` from the store project row
  and the checkout path via `checkoutPathFor` (the same locator the
  leak guard uses) and calls the plumbing; no project row (direct
  controller tests) keeps the legacy bare transition, so state-machine
  tests are unaffected. The seam input now carries `checkoutPath`.
- Events audit trail: clean → `transition` + `integration-recorded
  {mergeSha, targetBranch:'ai/integration', taskBranch, created}` in
  the same transaction; conflict/unavailable/dirty →
  `transition-refused` with reason `integration-conflict` /
  `integration-unavailable` / `integration-dirty-tree` naming the
  paths or message, thrown as `IllegalTransitionError` (409) like the
  other refusals. Malformed seam output also refuses fail-closed.
- Labels: web + TUI now say "Integrate into ai/integration"; the
  merge SHA surfaces via the existing event/activity rendering
  (`integration-recorded` cases in web `activityTextFor` and TUI
  `humanEventText`).

## ADR-028 fence

Only `refs/heads/ai/integration` is ever written (created from the
target branch tip, never the reverse). The target/protected branch is
read-only input; `approveMerge` still requires a human. No `main`
write path exists in the new code.

## Platforms

Plumbing is cross-platform (ADR-023). `merge-tree --write-tree`
needs git ≥ 2.38 (2022); older hosts get an `integration-unavailable`
refusal naming the failing command, never a half-merge.
