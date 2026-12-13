# Branch and worktree cleanup (R-D06), 2026-12-13

Lead architect: Claude (lease epoch 14). Input: `../branch-worktree-inventory-2026-12-13/INVENTORY.md`.

- **Before:** 212 local branches (`branches-before.txt`), about 200 worktrees.
- **Rule:** delete a branch only if it is an ancestor of the pushed `origin/docs/foundation`. Remove a worktree only if it is clean or its leftovers were archived first.
- **Removed:** 114 clean merged worktrees and their branches; 18 merged branch-only refs; 37 dirty merged worktrees, whose uncommitted diffs and untracked files were archived first; 36 more merged branches confirmed against `origin/docs/foundation`; 2 prunable `/tmp` worktrees.
- **Remote:** deleted 5 merged task branches (PRs #72, #77, #78, #81, #90, all MERGED) and `website/premium-redesign`. Both its local (b93217a) and remote (49db8d4) heads are in foundation.
- **Leftover archive:** kept outside the repo at `~/.local/share/devweft-dev-archive/2026-12-13/`, which holds `INDEX.txt` plus a `*.patch` / `*.untracked.tgz` per worktree (130 MB). It may hold private runtime data, so it is not committed.
- **Permanent branches:** `main`, `docs/foundation`, and `website`. `website` was created from `docs/foundation` 1c559a8, which already contains every `website/premium-redesign` commit.
- **Temporary branches kept, with reasons:**
  - `task/m10-06-protected-exec-paths`: active, PR #97, F1/F2 correction.
  - `task/m10-06-reconcile`: Grok's reconcile plan, 1 unmerged commit.
  - `task/m17-website-premium-vibe`: preserved and superseded, `f240e20`.
  - `task/r-g01-brand-system`: active.
  - `task/r-g01-brand-design-system`: Grok's proposal source, untracked only.
  
  Each is removed once integrated or explicitly retired.
- **After:** `branches-after.txt`.

## Second pass (epoch 14, after R-J01/R-H01/R-L02 integration)

- **Removed:** 16 worktrees and their local branches.
  - 14 were merged into `docs/foundation` and deleted with `git branch -d`: m10-06-protected-exec-paths, r-b02, r-b04, r-b06, r-b07, both r-g01 worktrees, r-h01, r-i01, r-j01, r-l02, r-m02, r-m03, r-m04.
  - `task/m10-06-reconcile` is obsolete, because M10-06 is integrated. It was saved as `task_m10-06-reconcile.bundle` and then deleted.
  - The local `task/m17-website-premium-vibe` was saved as `task_m17-website-premium-vibe.bundle` and then deleted.
- **Remote:** the merged `origin/task/m10-06-protected-exec-paths` was deleted. `origin/task/m17-website-premium-vibe` is unmerged and superseded by the owner brand. It is kept until the owner decides (OA-26).
- **Leftovers archived first** in `~/.local/share/devweft-dev-archive/2026-12-13/`, all mode 0600, listed in `INDEX.txt`:
  - the untracked `brand-design-system` draft;
  - the R-L02 Playwright traces, which contain session tokens and were never committed.
- **After:**
  - Local branches: `docs/foundation`, `website`, and the active `task/r-j02-product-screens`.
  - Remote branches: `main`, `docs/foundation`, `website`, and `task/m17-website-premium-vibe` (pending OA-26).
