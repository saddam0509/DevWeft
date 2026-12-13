# Branch / worktree inventory — 2026-12-13 (R-D06, MM-09)

**Task:** `da4869cd` (IMPL R-D06 inventory) · **Base:** `f9afcdfa0cbe17f7b4554082cbdae3cf0593b7ff` (`docs/foundation`)
· **Worktree:** `task/r-d06-branch-inventory` at `/home/sadi/Projects/DevWeft-worktrees/r-d06-branch-inventory`
· **Method (read-only):** `git branch -avv`, `git worktree list --porcelain`, per-worktree `git status --porcelain` / `git status -sb`,
`git merge-base --is-ancestor <tip> docs/foundation` and `git rev-list --count docs/foundation..<tip>` / `<tip>..docs/foundation`.
No `git fetch` was run, so remote refs are as last fetched on this host. **Nothing was deleted, pruned, or pushed.**
Counts below were machine-generated from the raw collector output and cross-checked branch-by-branch (see §9).

## 0. Headline result

| Population | Count |
|---|---:|
| Local branches | 207 (+ 2 permanents = **209**) |
| Remote branches (`origin`) | 9 named refs (+ `origin` HEAD alias = 10 lines) |
| Worktrees registered | **190** (183 under `~/Projects/DevWeft-worktrees/`, 1 main checkout, 6 under `/tmp`) |
| — of which prunable (directory gone) | 6 |
| Local branch `main` | **does not exist** (only `origin/main`) |

Against the 3-permanent-branch policy (`main`, `docs/foundation`, `website`):

- **Permanent keepers (3):** `docs/foundation` (local D) · `website/premium-redesign` (local tip 8 behind `docs/foundation`, 2 ahead of its remote — candidate to become `website`) · `main` (**remote-only:** `origin/main` @ `7d4477c`, the initial commit; no local `main` exists).
- **Only 2 branches are truly unmerged:** `task/m10-06-protected-exec-paths` (3 unique commits + 1 dirty file) and its companion `task/m10-06-reconcile` (1 unique commit, clean). Everything else is an ancestor of `docs/foundation` — but **69 of those worktrees are dirty** with uncommitted work that `merge-base` cannot see. A dirty-but-ancestor worktree is **not** safe to delete until its uncommitted files are committed elsewhere or confirmed disposable.
- **Safe-to-delete-after-confirm candidates (no action needed beyond confirmation):** 107 clean merged worktrees + 4 trivially-dirty (`node_modules` only) + 21 branches with no worktree + 4 branches whose worktree is already gone (prunable) — see safety classes in §1.

## 1. Safety classes used in this report

| Class | Meaning | Delete action (for Claude/owner — **not** done here) |
|---|---|---|
| **KEEP-PERMANENT** | One of the 3 permanent branches | Never delete |
| **PRESERVE-UNMERGED** | Tip not ancestor of `docs/foundation` (unique commits exist only here) | Merge or cherry-pick first; **do not delete** |
| **PRESERVE-DIRTY** | Tip is ancestor, but worktree has uncommitted changes | Commit/stash elsewhere and confirm, then re-classify; **do not delete yet** |
| **PRUNABLE-EMPTY** | Worktree directory already missing (`prunable`); branch tip is ancestor | `git worktree prune` (registration only) + delete branch after confirm |
| **SAFE-AFTER-CONFIRM** | Tip ancestor of `docs/foundation`, worktree clean (or `node_modules`-only) | Remove worktree, then delete branch — cheap and reversible while tip stays reachable from `docs/foundation` |
| **SAFE-NOWT** | Branch with no worktree, tip ancestor | Delete branch after confirm (no worktree step) |

> ⚠️ "Ancestor of `docs/foundation`" proves the *committed* tip is reachable from `docs/foundation`. It says nothing about *uncommitted* files in the worktree. That is why 69 ancestor-but-dirty worktrees are PRESERVE-DIRTY, not SAFE.

## 2. Permanent keepers (3-permanent-branch policy)

| Permanent slot | Branch | Local tip | Remote | State | Safety class |
|---|---|---|---|---|---|
| Integration | `docs/foundation` | `f9afcdf` | `origin/docs/foundation` @ `f9afcdf` (in sync) | Main checkout `/home/sadi/Projects/DevWeft` is **dirty (6 entries)** — another session's live work; do not touch | **KEEP-PERMANENT** |
| Website (proposed) | `website/premium-redesign` | `b93217a` | `origin/website/premium-redesign` @ `49db8d4` (local **ahead 2** — unpushed) | **Ancestor of `docs/foundation`** (8 behind it); clean. Its 2 unpushed commits are already in `docs/foundation`, so pushing is optional once it is an ancestor — but do not delete the local branch before the rename to `website` is decided | **KEEP-PERMANENT** (rename to `website` pending owner/architect decision) |
| Release trunk | *(none locally)* | — | `origin/main` @ `7d4477c` ("Initial commit") | **No local `main` branch exists.** `origin/main` is an ancestor of `docs/foundation` (609 behind). 40 `am/*` branches still track `origin/main` as upstream — stale upstream config pointing at the initial commit | **KEEP-PERMANENT (remote-only)** — create/track local `main` only when the `main` cutover happens; until then, do not delete `origin/main` |

Notes:

- `website/premium-redesign` local tip `b93217a` is the merge-base with `docs/foundation`: the website branch's history is fully contained in `docs/foundation`, and `docs/foundation` is 8 commits ahead. Renaming `website/premium-redesign` → `website` (local + remote) is therefore a pure ref rename with no history loss — but it is **not** done in this task.
- The 2 unpushed website commits (`b93217a`, `11dfcfe`) already exist in `docs/foundation`, so the local-ahead state is harmless.

## 3. 🚫 PRESERVE — unmerged tips (must not be deleted)

Only two branches in the entire repo have commits not reachable from `docs/foundation`. Both belong to the M10-06 protected-execution-paths workstream and are **also published on the remote**, so even a local mistake would not lose them — but they must be integrated or explicitly abandoned first.

| Branch | Tip | Unique commits vs `docs/foundation` | Worktree dirty? | Worktree | Remote |
|---|---|---:|---|---|---|
| `task/m10-06-protected-exec-paths` | `7250371` | **3** (`7250371` lint fixes · `42721ee` merge · `dd376b4` M10-06 #92) | **Yes — 1 modified file** (`packages/devweft/src/sandbox/sandbox.test.ts`, +53 lines, uncommitted) | `/home/sadi/Projects/DevWeft-worktrees/m10-06-protected-exec-paths` | `origin/task/m10-06-protected-exec-paths` @ same tip |
| `task/m10-06-reconcile` | `ba8d34c` | **1** (`ba8d34c` "M10-06 reconcile: findings + integrate plan (OA-20 pre-review evidence)") | No (clean) | `/home/sadi/Projects/DevWeft-worktrees/m10-06-reconcile` | *(local only)* |

**Recommendation:** integrate `task/m10-06-protected-exec-paths` (commit or discard its 1 dirty test file first), then archive `task/m10-06-reconcile`'s findings into the integrated change. Only after both tips are ancestors of `docs/foundation` do they drop to SAFE-AFTER-CONFIRM.

## 4. ⚠️ PRESERVE-DIRTY — ancestor tips with uncommitted work (69 worktrees)

These branches are ancestors of `docs/foundation`, so their *committed* history is safe — but each worktree below has uncommitted changes that exist **nowhere else**. Deleting the worktree would discard them. This is the largest risk group in the inventory and the reason a `git branch --merged` sweep alone would be unsafe.

### 4a. Trivially dirty — `node_modules` only (4) → effectively SAFE-AFTER-CONFIRM

| Branch | Tip | Behind `docs/foundation` | Worktree |
| --- | --- | --- | --- |
| `am/m16-assets-fragments` | f1730b2 | 15 | `WT/m16-assets-fragments` |
| `task/m12-cli-tui-lazy-ink` | a23c2ce | 102 | `WT/m12-cli-tui-lazy-ink` |
| `task/m12-retire-coming-next-fixtures` | 530ac29 | 108 | `WT/m12-retire-coming-next-fixtures` |
| `task/m12-tui-setup-web-settings` | 6c2d072 | 113 | `WT/m12-tui-setup-web-settings-doctor` |


### 4b. Really dirty — uncommitted source/docs/evidence (65)

Each row's dirty count is `git status --porcelain` lines (untracked evidence dirs count as 1 line each). Inspect the named worktree before any deletion; commit the changes to their intended branch or confirm they are superseded by work already on `docs/foundation`.

| Branch | Tip | Behind | Dirty | Worktree |
| --- | --- | --- | --- | --- |
| `am/app-e2e-installed` | 9603c6e | 60 | 4 | `WT/app-e2e-installed` |
| `am/bla-assess` | ef7a1db | 48 | 1 | `WT/bla-assess` |
| `am/browser-ff-wk-2` | 58e37d3 | 32 | 1 | `WT/browser-ff-wk-2` |
| `am/docs-release-reconcile` | 4ec4916 | 65 | 3 | `WT/docs-release-reconcile` |
| `am/fix-d1-tasks-empty` | e63a955 | 56 | 5 | `WT/fix-d1-tasks-empty` |
| `am/fix-d2-sea-licences` | e63a955 | 56 | 9 | `WT/fix-d2-sea-licences` |
| `am/fix-d4-tui-nontty` | e63a955 | 56 | 4 | `WT/fix-d4-tui-nontty` |
| `am/impl-audit-02-repo-build` | 3e31d5e | 46 | 1 | `WT/impl-audit-02-repo-build` |
| `am/impl-audit-03-oa-pack` | 3e31d5e | 46 | 1 | `WT/impl-audit-03-oa-pack` |
| `am/impl-audit-04-watchdog-ci` | 3e31d5e | 46 | 2 | `WT/impl-audit-04-watchdog-ci` |
| `am/impl-audit-05-browser` | 3e31d5e | 46 | 1 | `WT/impl-audit-05-browser` |
| `am/impl-audit-06-gate-refresh` | 3e31d5e | 46 | 1 | `WT/impl-audit-06-gate-refresh` |
| `am/impl-audit-07-status-annotate` | 60ad0ae | 44 | 3 | `WT/impl-audit-07-status-annotate` |
| `am/impl-audit-08-web-publish` | 60ad0ae | 44 | 1 | `WT/impl-audit-08-web-publish` |
| `am/impl-audit-matrix-refresh` | 1da8b31 | 42 | 2 | `WT/impl-audit-matrix-refresh` |
| `am/impl-browser-interact` | 3313248 | 41 | 1 | `WT/impl-browser-interact` |
| `am/impl-git-remote-push` | c34555d | 36 | 2 | `WT/impl-git-remote-push` |
| `am/impl-mobile-settings` | 6e4038d | 37 | 3 | `WT/impl-mobile-settings` |
| `am/impl-provider-badcred` | 6e4038d | 37 | 1 | `WT/impl-provider-badcred` |
| `am/impl-sea-ui-assets` | b071492 | 68 | 14 | `WT/impl-sea-ui-assets` |
| `am/impl-typecheck-verify` | 3313248 | 41 | 1 | `WT/impl-typecheck-verify` |
| `am/impl-vault-fail-matrix` | 3313248 | 41 | 4 | `WT/impl-vault-fail-matrix` |
| `am/m15-hygiene-terminal` | 9ad9f07 | 19 | 9 | `WT/m15-hygiene-terminal` |
| `am/m15-interactive` | 9ad9f07 | 19 | 7 | `WT/m15-interactive` |
| `am/m15-pages-tests` | 9ad9f07 | 19 | 9 | `WT/m15-pages-tests` |
| `am/m16-arch-providers` | f1730b2 | 15 | 7 | `WT/m16-arch-providers` |
| `am/m16-home-how` | f1730b2 | 15 | 6 | `WT/m16-home-how` |
| `am/m16-platforms-tests` | f1730b2 | 15 | 7 | `WT/m16-platforms-tests` |
| `am/matrix-footnotes` | 8e56bc5 | 34 | 2 | `WT/matrix-footnotes` |
| `am/probe-named-skills` | 7d4477c | 609 | 1 | `WT/probe-named-skills` |
| `am/probe-openspec-graphify` | 7d4477c | 609 | 1 | `WT/probe-openspec-graphify` |
| `am/sched-evidence` | 82ccda9 | 31 | 1 | `WT/sched-evidence` |
| `am/sea-mobile-rebuild` | 8e56bc5 | 34 | 1 | `WT/sea-mobile-rebuild` |
| `am/sea-notices-retest` | d551b87 | 50 | 1 | `WT/sea-notices-retest` |
| `am/sea-reinstall-embed` | 9603c6e | 60 | 1 | `WT/sea-reinstall-embed` |
| `am/sea-upgrade-rollback` | 39c32a2 | 33 | 1 | `WT/sea-upgrade-rollback` |
| `am/spec-sea-ui-assets` | 10e727c | 72 | 1 | `WT/spec-sea-ui-assets` |
| `am/tui-pty-evidence` | 58e37d3 | 32 | 1 | `WT/tui-pty-evidence` |
| `am/tui-selection-keys` | 82ccda9 | 31 | 4 | `WT/tui-selection-keys` |
| `am/web-arch-providers` | 9b4556d | 28 | 10 | `WT/website-foundation-worktrees/web-arch-providers` |
| `am/web-home` | 9b4556d | 28 | 7 | `WT/website-foundation-worktrees/web-home` |
| `am/web-how-audiences` | 9b4556d | 28 | 8 | `WT/website-foundation-worktrees/web-how-audiences` |
| `am/web-oss-start` | 9b4556d | 28 | 8 | `WT/website-foundation-worktrees/web-oss-start` |
| `docs/architect-epoch-8` | 57f1886 | 89 | 4 | `WT/architect-epoch-8` |
| `docs/codex-tooling` | f85edb0 | 504 | 1 | `WT/codex-tooling` |
| `docs/graphify-epoch-10` | fcd5f4b | 3 | 2 | `WT/graphify-epoch-10` |
| `docs/spec-ops-durable-quota-probe-ack` | 57f1886 | 89 | 1 | `WT/spec-ops-durable-quota-probe-ack` |
| `task/audit-capability-evidence` | ccc1da3 | 80 | 1 | `WT/audit-capability-evidence` |
| `task/ci-lint-recovery` | 57f1886 | 89 | 2 | `WT/ci-lint-recovery` |
| `task/cli-status-project-oneshot` | 57f1886 | 89 | 3 | `WT/spec-cli-status-project-oneshot` |
| `task/consent-notice-typo` | fcd5f4b | 3 | 1 | `WT/consent-notice-typo` |
| `task/epoch-10-release-handover` | fcd5f4b | 3 | 5 | `WT/epoch-10-release-handover` |
| `task/impl-ops-continuous-scheduler` | db38580 | 76 | 14 | `WT/impl-ops-continuous-scheduler` |
| `task/impl-ops-watchdog-quota-hardening` | c1b47c7 | 77 | 3 | `WT/impl-ops-watchdog-quota-hardening` |
| `task/m13-sea-serve-browser-boundary` | 57f1886 | 89 | 10 | `WT/spec-sea-serve-browser-boundary` |
| `task/m13-website-hosted-links` | 57f1886 | 89 | 3 | `WT/spec-website-hosted-links` |
| `task/m17-website-premium-vibe` | fcd5f4b | 3 | 8 | `WT/spec-website-premium-vibe` |
| `task/ops-continuous-scheduler-reliability` | ccc1da3 | 80 | 1 | `WT/ops-continuous-scheduler-reliability` |
| `task/ops-watchdog-quota-hardening` | ccc1da3 | 80 | 1 | `WT/ops-watchdog-quota-hardening` |
| `task/r-a01-architecture-audit` | f9afcdf | 0 | 1 | `WT/r-a01-architecture-audit` |
| `task/r-f01-ux-research` | f9afcdf | 0 | 1 | `WT/r-f01-ux-research` |
| `task/r-g01-brand-design-system` | f9afcdf | 0 | 1 | `WT/r-g01-brand-design-system` |
| `task/r-k01-user-local-install` | f9afcdf | 0 | 1 | `WT/r-k01-user-local-install` |
| `task/r-m01-security-review` | f9afcdf | 0 | 1 | `WT/r-m01-security-review` |
| `task/rb01-probe-ack-scrolled-banner` | f9afcdf | 0 | 5 | `WT/rb01-probe-ack` |
| `task/release-checkpoint-verification` | 57f1886 | 89 | 5 | `WT/release-checkpoint-verification` |
| `task/skill-cli-decision-result` | fcd5f4b | 3 | 3 | `WT/spec-skill-cli-decision-result` |
| `task/ubuntu-packaged-install` | ccc1da3 | 80 | 7 | `WT/ubuntu-packaged-install` |
| `task/website-qa-defects-d1-d2` | c1b47c7 | 77 | 3 | `WT/website-qa-defects` |


> The main checkout `docs/foundation` also appears dirty (6 entries: `SESSION-HANDOVER.md`, `docs/planning/MASTER-PROGRAMME.md`, untracked `docs/research/evidence/architecture-product-audit-2026-12-13/`, …). That is live architect work in progress — classed KEEP-PERMANENT, listed here only for completeness; it is excluded from the 69 above (69 = non-permanent dirty worktrees).

## 5. ✅ SAFE-AFTER-CONFIRM — clean merged worktrees (107)

Tip is an ancestor of `docs/foundation` and the worktree is clean, so removing the worktree and deleting the branch loses nothing (the commits stay reachable from `docs/foundation`; the branch name can be recreated from any reachable commit if ever needed). "Behind" = how far `docs/foundation` has moved past the tip — purely informational.

Includes `task/r-d06-branch-inventory` itself (this task's worktree, tip = `f9afcdf`) — delete it only after this report is integrated, as with every other row.

| Branch | Tip | Behind | Worktree |
| --- | --- | --- | --- |
| `am/browser-ff-wk` | 7d4477c | 609 | `WT/browser-ff-wk` |
| `am/verify-m10-02-c1` | 7d4477c | 609 | `WT/verify-m10-02-c1` |
| `docs/spec-m2-08-serve-wiring` | 2ee0ad7 | 457 | `WT/spec-m2-08-serve-wiring` |
| `docs/spec-m3-08-release-0-3-wiring` | 3f3cfaa | 416 | `WT/spec-m3-08` |
| `docs/spec-wave4-owner-features` | bec6fb1 | 408 | `WT/spec-wave4` |
| `task/cli-setup-followups` | 57f1886 | 89 | `WT/cli-setup-followups` |
| `task/epoch-10-integration-preflight` | 305d19b | 2 | `WT/epoch-10-integration-preflight` |
| `task/installed-consent-verification` | fcd5f4b | 3 | `WT/installed-consent-verification` |
| `task/installed-tui-selection-retest` | fcd5f4b | 3 | `WT/installed-tui-selection-retest` |
| `task/local-setup-ui-verification` | 57f1886 | 89 | `WT/local-setup-ui-verification` |
| `task/m1-01-repository-scaffold` | 9314e7f | 535 | `WT/m1-01` |
| `task/m1-02-ci-typecheck` | a296366 | 385 | `WT/m1-02-ci-typecheck` |
| `task/m1-03a-platform` | 745d396 | 530 | `WT/m1-03a-platform` |
| `task/m1-03b-configuration` | f91fbb9 | 530 | `WT/m1-03b-configuration` |
| `task/m1-03c-logging` | ec6d653 | 530 | `WT/m1-03c-logging` |
| `task/m1-04-store` | ee22f6c | 521 | `WT/m1-04-store` |
| `task/m1-04b-store-writers` | 0e74f43 | 512 | `WT/m1-04b-store-writers` |
| `task/m1-05-sandbox-linux` | bc86719 | 530 | `WT/m1-05-sandbox-linux` |
| `task/m1-06-task-state-machine` | 8547b70 | 517 | `WT/m1-06-task-state-machine` |
| `task/m1-07-loopback-api` | d622f29 | 517 | `WT/m1-07-loopback-api` |
| `task/m1-08-eligible` | 0377ceb | 530 | `WT/m1-08-eligible` |
| `task/m1-09-checkout` | 3ed09f7 | 512 | `WT/m1-09-checkout` |
| `task/m1-10-process-backend` | df77793 | 509 | `WT/m1-10-process-backend` |
| `task/m1-11-cli` | ad64169 | 507 | `WT/m1-11-cli` |
| `task/m1-12-restart-reconciliation` | d806c9a | 494 | `WT/m1-12-restart-reconciliation` |
| `task/m1-13-release-gate` | 9d69141 | 489 | `WT/m1-13-release-gate` |
| `task/m1-14-reviewed-overlay` | 191141f | 485 | `WT/m1-14-reviewed-overlay` |
| `task/m1-15-typecheck-zero` | 608b9d8 | 352 | `WT/m1-15-typecheck-zero` |
| `task/m1-16-lint-gate` | 64657d6 | 307 | `WT/m1-16-lint-gate` |
| `task/m10-01-agent-plugins` | 50b1a94 | 203 | `WT/m10-01-agent-plugins` |
| `task/m10-02-egm-review-step` | f35c7da | 175 | `WT/m10-02-egm-review-step` |
| `task/m10-03-setup-wizard` | c72531f | 182 | `WT/m10-03-setup-wizard` |
| `task/m10-04-roles-recipes-ui` | fde3165 | 179 | `WT/m10-04-roles-recipes-ui` |
| `task/m10-05-live-dashboard-vault-ui` | c3af50f | 186 | `WT/m10-05-live-dashboard-vault-ui` |
| `task/m11-01-learning-panels` | 6b8a55d | 160 | `WT/m11-01-learning-panels` |
| `task/m11-02-web-a11y` | 42dfafa | 154 | `WT/m11-02-web-a11y` |
| `task/m11-03-first-ten-minutes` | 6979409 | 166 | `WT/m11-03-first-ten` |
| `task/m11-04-task-templates` | 7dd6f5b | 150 | `WT/m11-04-task-templates` |
| `task/m12-01-setup-deeplink` | f4b2dbb | 145 | `WT/m12-01-setup-deeplink` |
| `task/m12-review-workflow` | 54ac51c | 120 | `WT/m12-review-workflow` |
| `task/m12-web-project-registration` | 27477bf | 135 | `WT/m12-web-project-registration` |
| `task/m12-web-review-workflow` | b3f61cd | 120 | `WT/m12-web-review-workflow` |
| `task/m13-website-brand` | 2dc7dfc | 97 | `WT/m13-website-brand` |
| `task/m13-website-ci-og-metadata` | 5854090 | 93 | `WT/m13-website-ci-og` |
| `task/m17-independent-verification` | fcd5f4b | 3 | `WT/m17-independent-verification` |
| `task/m2-01-catalogue` | 427b936 | 474 | `WT/m2-01-catalogue` |
| `task/m2-02-priced-resolution` | 8a58bb8 | 474 | `WT/m2-02-priced-resolution` |
| `task/m2-03-accounts` | ca7e8ff | 463 | `WT/m2-03-accounts` |
| `task/m2-04-merit-ranking` | 9568d58 | 474 | `WT/m2-04-merit-ranking` |
| `task/m2-05-gateway-adapter` | ea775ac | 471 | `WT/m2-05-gateway-adapter` |
| `task/m2-06-leadership` | f6797ec | 460 | `WT/m2-06-leadership` |
| `task/m2-07-agent-manager-backend` | d4b132b | 381 | `WT/m2-07-agent-manager-backend` |
| `task/m2-08a-candidates` | 05dbe8c | 442 | `WT/m2-08a-candidates` |
| `task/m2-08b-leadership-wiring` | 1be5c0a | 438 | `WT/m2-08b-leadership-wiring` |
| `task/m2-09-provider-quota-view` | 01c121b | 401 | `WT/m2-09-provider-quota-view` |
| `task/m3-01-knowledge-index` | 9773710 | 454 | `WT/m3-01-knowledge-index` |
| `task/m3-02-knowledge-search` | 168719a | 422 | `WT/m3-02-knowledge-search` |
| `task/m3-03-skill-intake-core` | c364252 | 454 | `WT/m3-03-skill-intake-core` |
| `task/m3-04-skill-intake-decisions` | bbc2765 | 434 | `WT/m3-04-skill-intake-decisions` |
| `task/m3-05-skill-registry` | ae49b16 | 418 | `WT/m3-05-skill-registry` |
| `task/m3-06-test-evidence` | 5fe3a57 | 450 | `WT/m3-06-test-evidence` |
| `task/m3-07-browser-manager` | 1fdb458 | 436 | `WT/m3-07-browser-manager` |
| `task/m3-08-release-0-3-wiring` | db00aad | 411 | `WT/m3-08-release-0-3-wiring` |
| `task/m3-09-worker-supervision` | bf3b06c | 389 | `WT/m3-09-worker-supervision` |
| `task/m3-10-playwright-adapter` | a3d4698 | 377 | `WT/m3-10-playwright-adapter` |
| `task/m4-01-git-remote` | 0556c81 | 447 | `WT/m4-01-git-remote` |
| `task/m4-02-project-onboarding` | 4b181da | 426 | `WT/m4-02-project-onboarding` |
| `task/m5-01-web-ui-foundation` | fb6d5f5 | 373 | `WT/m5-01-web-ui-foundation` |
| `task/m5-02-web-ui-views` | 55d2432 | 337 | `WT/m5-02-web-ui-views` |
| `task/m5-03-tui` | 0ff28dc | 325 | `WT/m5-03-tui` |
| `task/m6-01-adaptive-concurrency` | 5eb869c | 394 | `WT/m6-01-adaptive-concurrency` |
| `task/m6-02-local-models` | b772499 | 406 | `WT/m6-02-local-models` |
| `task/m6-03-transparency` | d7f0484 | 363 | `WT/m6-03-transparency` |
| `task/m6-04-learning-support` | 9d61012 | 348 | `WT/m6-04-learning-support` |
| `task/m6-05-sandbox-macos-windows` | 46f2d08 | 299 | `WT/m6-05-sandbox-macos-windows` |
| `task/m6-05b-sandbox-os-fixes` | 9b335a9 | 292 | `WT/m6-05b-sandbox-os-fixes` |
| `task/m6-06-sea-packaging` | 09db04f | 311 | `WT/m6-06-sea-packaging` |
| `task/m7-01-plugin-host` | b53e2f8 | 371 | `WT/m7-01-plugin-host` |
| `task/m7-02-plugin-intake` | 5b9dec7 | 333 | `WT/m7-02-plugin-intake` |
| `task/m7-02b-plugin-intake-api` | c9f8970 | 318 | `WT/m7-02b-plugin-intake-api` |
| `task/m7-03-remote-access` | 3643519 | 343 | `WT/m7-03-remote-access` |
| `task/m7-04-specialist-integrations` | f149cc1 | 303 | `WT/m7-04-specialist-integrations` |
| `task/m7-04b-specialist-mcp` | 310b1db | 294 | `WT/m7-04b-specialist-mcp` |
| `task/m8-01-sandbox-l2-sealed` | 2faacb1 | 256 | `WT/m8-01-sandbox-l2-sealed` |
| `task/m8-02-windows-owner-acl` | 4576f07 | 276 | `WT/m8-02-windows-owner-acl` |
| `task/m8-03-web-plugin-approvals` | 122a502 | 283 | `WT/m8-03-web-plugin-approvals` |
| `task/m8-04-e2e-fixes` | 2e767dd | 271 | `WT/m8-04-e2e-fixes` |
| `task/m8-05-runbook-path-fixes` | 0fa5cd0 | 267 | `WT/m8-05-runbook-path-fixes` |
| `task/m8-06-l1-agent-paths` | f3ca492 | 249 | `WT/m8-06-l1-agent-paths` |
| `task/m8-07-readme` | d4e75d2 | 246 | `WT/m8-07-readme` |
| `task/m9-01-web-foundation` | 7d495a3 | 191 | `WT/m9-01-web-foundation` |
| `task/m9-02-key-vault` | 1e46d7e | 219 | `WT/m9-02-key-vault` |
| `task/m9-03-discovery` | 42c9988 | 233 | `WT/m9-03-discovery` |
| `task/m9-04-roles` | 6f89680 | 238 | `WT/m9-04-roles` |
| `task/m9-05-recipes` | eb7dead | 211 | `WT/m9-05-recipes` |
| `task/m9-06-tui-mission-control` | 8a95049 | 195 | `WT/m9-06-tui-mission-control` |
| `task/m9-07-load-hysteresis` | d830d70 | 228 | `WT/m9-07-load-hysteresis` |
| `task/ops-am-grok-status-delivery` | 95b73cd | 133 | `WT/ops-am-grok-status-delivery` |
| `task/ops-architect-failover` | a86be0f | 401 | `WT/ops-architect-failover` |
| `task/ops-nonblocking-development` | 297911e | 123 | `WT/ops-nonblocking-development` |
| `task/ops-priority-architect-recovery` | 711f72d | 138 | `WT/ops-priority-architect-recovery` |
| `task/ops-watchdog-handback-recovery` | 43946ee | 6 | `WT/ops-watchdog-handback-recovery` |
| `task/product-capability-evidence` | d430468 | 137 | `WT/product-capability-evidence` |
| `task/r-d06-branch-inventory` | f9afcdf | 0 | `WT/r-d06-branch-inventory` |
| `task/skill-cli-packaged-verification` | fcd5f4b | 3 | `WT/skill-cli-packaged-verification` |
| `task/ubuntu-release-verification` | 57f1886 | 89 | `WT/ubuntu-release-verification` |
| `task/website-preview-verification` | 57f1886 | 89 | `WT/website-preview-verification` |


## 6. 🧹 PRUNABLE-EMPTY — worktree directory already gone (6 registrations, 4 branches)

`git worktree list` reports these as `prunable` (the `/tmp/…` directories no longer exist). All 4 named branches' tips are ancestors of `docs/foundation`, so after a confirm, `git worktree prune` + branch deletion is the cheapest cleanup in the repo. The 2 detached entries have no branch at all.

| Branch | Tip | Gone worktree path | Tip ancestor of `docs/foundation`? |
|---|---|---|---|
| `docs/codex-continuity` | `8527263` | `/tmp/devweft-codex-continuity` | yes |
| `task/m1-11-serve-corrections` | `f85edb0` | `/tmp/devweft-m1-11-serve-corrections` | yes |
| `docs/spec-m1-12-restart-reconciliation` | `16246d4` | `/tmp/devweft-m1-12-spec` | yes |
| `docs/spec-m2-priced-candidate-resolution` | `4efcddd` | `/tmp/devweft-m2-eligibility-spec` | yes |
| *(detached)* `f85edb0` | `f85edb0` | `/tmp/devweft-m1-11-review-on-foundation` | yes (same commit as `docs/codex-tooling`/`task/m1-11-serve-corrections`) |
| *(detached)* `84769da` | `84769da` | `/tmp/devweft-m8-04-independent` | yes |

## 7. SAFE-NOWT — branches with no worktree (21)

All are `docs/spec-*` branches whose tips are ancestors of `docs/foundation` (the archived-spec branches, e.g. "spec: … archived (#N)"). No worktree step needed — branch deletion after confirm only.

| Branch | Tip | Tip ancestor of `docs/foundation`? |
| --- | --- | --- |
| `docs/spec-architect-leadership` | b15029b | yes |
| `docs/spec-browser-evidence` | a010c5e | yes |
| `docs/spec-cli-status-project-oneshot` | 57f1886 | yes |
| `docs/spec-client-api-admission` | 7409114 | yes |
| `docs/spec-config-platform-logging` | 5a9a4a8 | yes |
| `docs/spec-device-local-models` | 23608b3 | yes |
| `docs/spec-git-github-onboarding` | 0ff5360 | yes |
| `docs/spec-knowledge-index` | 6491a79 | yes |
| `docs/spec-learning-support` | 474a07e | yes |
| `docs/spec-plugin-interface` | a7a14d4 | yes |
| `docs/spec-presentation-surfaces` | 58dc59d | yes |
| `docs/spec-provider-catalogue-eligibility` | 13c729b | yes |
| `docs/spec-sea-serve-browser-boundary` | 57f1886 | yes |
| `docs/spec-skill-cli-decision-result` | fcd5f4b | yes |
| `docs/spec-skill-intake` | d771c77 | yes |
| `docs/spec-specialist-integrations` | 0668caf | yes |
| `docs/spec-task-lifecycle-controller` | e299edb | yes |
| `docs/spec-third-party-transparency` | 1f04766 | yes |
| `docs/spec-website-hosted-links` | 57f1886 | yes |
| `docs/spec-website-premium-vibe` | fcd5f4b | yes |
| `docs/spec-worker-execution-sandbox` | 194e9bd | yes |


## 8. Remote vs local-only

Remote refs as last fetched (no fetch was run for this inventory). `origin/HEAD` → `origin/main`.

| Remote ref | Tip |
| --- | --- |
| `origin` | 7d4477c |
| `origin/docs/foundation` | f9afcdf |
| `origin/main` | 7d4477c |
| `origin/task/m10-06-protected-exec-paths` | 7250371 |
| `origin/task/m6-05b-sandbox-os-fixes` | 9b335a9 |
| `origin/task/m8-01-sandbox-l2-sealed` | f9f19d5 |
| `origin/task/m8-02-windows-owner-acl` | 2ff8074 |
| `origin/task/m8-06-l1-agent-paths` | 0c53259 |
| `origin/task/m9-02-key-vault` | 1e46d7e |
| `origin/website/premium-redesign` | 49db8d4 |


### 8a. Local-only branches

**200 of 209 local branches have no remote counterpart** (no upstream, or an upstream that is not their own branch): all `task/*` except the 6 below, all `am/*` (40 of them track the stale `origin/main`/`origin/docs/foundation`), all `docs/*` except `docs/foundation` and `website/premium-redesign`. Deleting them locally therefore never touches the remote — but their tips are also **not backed up remotely**; they survive only because they are ancestors of `docs/foundation` (whose remote is current). The two PRESERVE-UNMERGED branches are the exception that proves the rule: `task/m10-06-reconcile` is local-only **and** unmerged — its single commit exists in exactly one place.

### 8b. Branches with a same-name remote (6 task branches + 2 permanents)

| Local branch | Remote | Local vs remote tip |
|---|---|---|
| `task/m10-06-protected-exec-paths` | `origin/task/m10-06-protected-exec-paths` | identical (`7250371`) |
| `task/m6-05b-sandbox-os-fixes` | `origin/task/m6-05b-sandbox-os-fixes` | identical (`9b335a9`) |
| `task/m9-02-key-vault` | `origin/task/m9-02-key-vault` | identical (`1e46d7e`) |
| `task/m8-01-sandbox-l2-sealed` | `origin/task/m8-01-sandbox-l2-sealed` | local ahead 25 (all already in `docs/foundation`) |
| `task/m8-02-windows-owner-acl` | `origin/task/m8-02-windows-owner-acl` | local ahead 6 (all already in `docs/foundation`) |
| `task/m8-06-l1-agent-paths` | `origin/task/m8-06-l1-agent-paths` | local ahead 2 (all already in `docs/foundation`) |

All six remote tips are ancestors of `docs/foundation` **except** `origin/task/m10-06-protected-exec-paths` (= the PRESERVE-UNMERGED branch). So the five merged remote task branches (`m6-05b`, `m8-01`, `m8-02`, `m8-06`, `m9-02`) are remote-delete candidates after the local delete; `m10-06` remote must stay until integration.

### 8c. Duplicate-tip branch groups (same commit, many names)

40+ branches point at a handful of shared commits — mostly Agent Manager worker worktrees created off the same base without ever committing (or committing identical evidence). Deleting all-but-one name per group loses nothing; deleting the last name also loses nothing **iff** the tip is an ancestor of `docs/foundation` (true for every group below except none — all shared tips here are ancestors). Dirty worktrees in these groups are still PRESERVE-DIRTY per §4 (their uncommitted files differ even though tips match).

| Shared tip | × | Branches |
| --- | --- | --- |
| 57f1886 | 14 | `docs/architect-epoch-8`, `docs/spec-cli-status-project-oneshot`, `docs/spec-ops-durable-quota-probe-ack`, `docs/spec-sea-serve-browser-boundary`, `docs/spec-website-hosted-links`, `task/ci-lint-recovery`, `task/cli-setup-followups`, `task/cli-status-project-oneshot`, `task/local-setup-ui-verification`, `task/m13-sea-serve-browser-boundary`, `task/m13-website-hosted-links`, `task/release-checkpoint-verification`, `task/ubuntu-release-verification`, `task/website-preview-verification` |
| fcd5f4b | 11 | `docs/graphify-epoch-10`, `docs/spec-skill-cli-decision-result`, `docs/spec-website-premium-vibe`, `task/consent-notice-typo`, `task/epoch-10-release-handover`, `task/installed-consent-verification`, `task/installed-tui-selection-retest`, `task/m17-independent-verification`, `task/m17-website-premium-vibe`, `task/skill-cli-decision-result`, `task/skill-cli-packaged-verification` |
| f9afcdf | 8 | `docs/foundation`, `task/r-a01-architecture-audit`, `task/r-d06-branch-inventory`, `task/r-f01-ux-research`, `task/r-g01-brand-design-system`, `task/r-k01-user-local-install`, `task/r-m01-security-review`, `task/rb01-probe-ack-scrolled-banner` |
| 3e31d5e | 5 | `am/impl-audit-02-repo-build`, `am/impl-audit-03-oa-pack`, `am/impl-audit-04-watchdog-ci`, `am/impl-audit-05-browser`, `am/impl-audit-06-gate-refresh` |
| 7d4477c | 4 | `am/browser-ff-wk`, `am/probe-named-skills`, `am/probe-openspec-graphify`, `am/verify-m10-02-c1` |
| f1730b2 | 4 | `am/m16-arch-providers`, `am/m16-assets-fragments`, `am/m16-home-how`, `am/m16-platforms-tests` |
| 9b4556d | 4 | `am/web-arch-providers`, `am/web-home`, `am/web-how-audiences`, `am/web-oss-start` |
| ccc1da3 | 4 | `task/audit-capability-evidence`, `task/ops-continuous-scheduler-reliability`, `task/ops-watchdog-quota-hardening`, `task/ubuntu-packaged-install` |
| e63a955 | 3 | `am/fix-d1-tasks-empty`, `am/fix-d2-sea-licences`, `am/fix-d4-tui-nontty` |
| 3313248 | 3 | `am/impl-browser-interact`, `am/impl-typecheck-verify`, `am/impl-vault-fail-matrix` |
| 9ad9f07 | 3 | `am/m15-hygiene-terminal`, `am/m15-interactive`, `am/m15-pages-tests` |
| 9603c6e | 2 | `am/app-e2e-installed`, `am/sea-reinstall-embed` |
| 58e37d3 | 2 | `am/browser-ff-wk-2`, `am/tui-pty-evidence` |
| 60ad0ae | 2 | `am/impl-audit-07-status-annotate`, `am/impl-audit-08-web-publish` |
| 6e4038d | 2 | `am/impl-mobile-settings`, `am/impl-provider-badcred` |
| 8e56bc5 | 2 | `am/matrix-footnotes`, `am/sea-mobile-rebuild` |
| 82ccda9 | 2 | `am/sched-evidence`, `am/tui-selection-keys` |
| f85edb0 | 2 | `docs/codex-tooling`, `task/m1-11-serve-corrections` |
| c1b47c7 | 2 | `task/impl-ops-watchdog-quota-hardening`, `task/website-qa-defects-d1-d2` |


## 9. Recommended deletion order (for Claude/owner — nothing deleted here)

1. **§6 prunable registrations** — `git worktree prune`, then delete the 4 branches. Zero risk, zero content.
2. **§7 no-worktree branches (21)** — plain `git branch -d` after confirm. All archived-spec tips, all ancestors.
3. **§5 clean merged worktrees (107)** — `git worktree remove <path>` then `git branch -d` (or `-D` where git refuses due to the shared-tip groups). Include `task/r-d06-branch-inventory` last, after this report lands on `docs/foundation`.
4. **§4a `node_modules`-only dirty (4)** — same as step 3 (the untracked `node_modules` symlink/dir is regenerable).
5. **§8b merged remote task branches (5)** — after their local counterparts in step 3: `git push origin --delete <branch>` for `m6-05b-sandbox-os-fixes`, `m8-01-sandbox-l2-sealed`, `m8-02-windows-owner-acl`, `m8-06-l1-agent-paths`, `m9-02-key-vault`. (Owner/architect action; never force.)
6. **§4b really-dirty worktrees (65)** — *last, and only per-worktree*: inspect the uncommitted files, land anything still wanted (commit to the task branch, then merge; or copy evidence dirs onto `docs/foundation`), confirm the rest is superseded, **then** remove. Do not batch-delete this group.
7. **§3 unmerged (2)** — integrate `task/m10-06-protected-exec-paths` (+ its dirty test file decision) and `task/m10-06-reconcile`; only then do they join step 3. Its remote (`origin/task/m10-06-protected-exec-paths`) joins step 5 after integration.
8. **Permanent-branch housekeeping (separate decisions, not deletions):** create local `main` when the cutover (`origin/main` @ `7d4477c`) is approved; rename `website/premium-redesign` → `website` locally and remotely. Re-point the 40 stale `am/*` upstreams (`origin/main`) as those branches are deleted in the steps above — no separate fix needed if the branches go away.

**Explicit non-actions:** do not run `git worktree prune` or any delete from this report without re-checking `git status` in the specific worktree first — statuses change as other sessions work (this inventory is a snapshot at `f9afcdf`, 2026-12-13).

## 10. Reproduction

```bash
git branch -avv
git worktree list --porcelain
for wt in $(git worktree list --porcelain | sed -n 's/^worktree //p'); do
  [ -d "$wt" ] && echo "== $wt" && git -C "$wt" status -sb | head -1                && git -C "$wt" status --porcelain | head -5
done
git merge-base --is-ancestor <tip> docs/foundation   # per branch/worktree tip
git rev-list --count docs/foundation..<tip>          # ahead (unique commits)
```

## 11. Skills applied

- **graphify** — Ran `graphify query "3-permanent-branch policy main docs foundation website branch"` before classifying the permanent-branch policy (returned the ADR-028 branch-policy node set). Per project rules, workers do not run `graphify update` or commit `graphify-out/`; only this inventory file (`docs/research/evidence/branch-worktree-inventory-2026-12-13/**`) was written, per the task's allowed-files list.
- **git-workflow-and-versioning** (`~/.agents/skills/git-workflow-and-versioning`) — Applied trunk-based-development / short-lived-branch discipline and worktree save-point reasoning: branches were classified by merge state (ancestor vs unique commits) and worktree dirtiness, delete-after-merge is recommended only where the tip remains reachable from the trunk (`docs/foundation`), and no force operations of any kind were used or proposed.
- **documentation-and-adrs** (`~/.agents/skills/documentation-and-adrs`) — Structured evidence doc: every count is traceable to a named command, safety classes are defined before use, and the "why" (uncommitted-work risk vs committed-tip reachability) is stated explicitly so the deleter does not have to re-derive it.

---

*Evidence snapshot only. No branches, worktrees, or files were deleted, pruned, merged, or pushed by this task.*
