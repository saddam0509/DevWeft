# Design: pinned-review-and-undo

## Context
- `integrateTaskBranch` (`checkout/merge.ts`) merges the tip it fetches at that moment. `reviews` and `task_runs` hold no commit.
- `GET /v1/tasks/:id/diff` prefers `state.diff` from a checkpoint, which the worker writes.
- `integrated` only leads to `approved-merge`. The clone and source `task/*` ref are pruned soon after integration (`checkout/prune.ts`), so undo must work from `ai/integration` alone.
- `specsync/index.ts` reads a ticked line with a non-ticking status as a hand tick.
- Ports: Store (ADR-017), checkout plumbing (ADR-022), loopback API (ADR-018).

## Goals / Non-Goals
**Goals:** merge exactly what was reviewed; give a safe way back.

**Non-Goals:** changing behaviour for manual-only projects, except recording the tested commit and pinning one-click merge from DevWeft's own clients.

## Decisions
1. **Columns.** One migration adds `task_runs.head_sha` and `reviews.head_sha`, both nullable.
2. **Opt-in pinned diff.** `?pinned=1` leaves the two existing diff requirements untouched. `checkout/diff.ts` resolves the tip once and diffs that SHA.
3. **Pin at review and at merge.** `integrateTaskBranch` takes `expectedTaskSha` and compares it with the fetched tip. The `integration-recorded` event also stores `taskSha` and `baseSha`.
4. **Unpinned clients fall back to manual.** Refusing them would break scripts and the classic TUI.
5. **Revert with plumbing.** `git merge-tree --write-tree --merge-base=<merge> <tip> <merge>^1`, then `commit-tree` and a compare-and-swap `update-ref`. This needs Git 2.40 or later; older Git gets `undo-unavailable`. The commit message carries a `DevWeft-Undo: <merge sha>` trailer, so a retry after a crash finds the revert and only finishes the status change.
6. **`rejected` as the end state.** No new status. The new edge is declared in its own requirement, as Redo on latest did, because "Allowed state transitions" is at the length limit. `retry` already creates a fresh follow-up, which avoids re-merging reverted commits that Git would treat as present.
7. **Dependents.** Refuse once any dependent has started. Dependents still in `draft` wait, as for any rejected dependency.
8. **Own merge only.** The idempotent path in `integrateTaskBranch` can record another commit as `mergeSha`. Undo requires two parents and, when known, `taskSha` as the second.
9. **Separate undo route** so the path-based passkey gate applies.
10. **Spec line.** `syncChange` learns which lines are pending untick from `integration-undone` events.

## Platforms
Same Git plumbing on Linux, macOS and Windows (ADR-023).

## Risks / Trade-offs
- Checks that rewrite tracked files are fine; only changes present before the run unpin it.
- The 512 KiB diff cap still applies to what a person sees.
- A later task without a declared dependency may rely on undone work. The confirmation says so.
- No ADR conflict. The ADR-046 amendment of 2027-01-02 covers undo from a phone.
