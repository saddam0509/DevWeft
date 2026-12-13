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
