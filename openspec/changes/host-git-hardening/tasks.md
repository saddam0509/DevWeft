# Tasks: host-git-hardening (R-M03, #114)

## 1. Shared helper + pointer validation (checkout/)

- [x] 1.1 Add `hardenedGitArgs` / `hardenedGitEnv` / `validateCheckoutGitDir` to `packages/devweft/src/checkout/index.ts` (pure, exported; null device per platform; `lstat`, no symlink follow). Proved by unit assertions in `packages/devweft/src/checkout/checkout.test.ts`.
- [x] 1.2 Wire the resume path: validate before git, run `rev-parse` hardened (`packages/devweft/src/checkout/index.ts` `create()` resume branch). Trusted-repo `rev-parse`/`update-ref` stay plain (documented boundary).

## 2. Leak-guard diff hardening (vault/)

- [x] 2.1 `scanBranchDiff` runs `diff` with `--no-ext-diff --no-textconv` + hardened `-c` argv and env (`packages/devweft/src/vault/leak-guard.ts`); default runner passes env (`packages/devweft/src/vault/backends.ts`). Existing `controller/leak-guard.test.ts` wiring tests still pass.

## 3. Security tests (node:test, deterministic, no network)

- [x] 3.1 Tampered `.git` pointer → resume refuses before git, marker absent (`checkout/checkout.test.ts`).
- [x] 3.2 `core.fsmonitor=<marker script>` in checkout config → host `rev-parse`/`diff` does not execute it, marker absent (`checkout/checkout.test.ts` + `vault/leak-guard.test.ts`).
- [x] 3.3 `core.hooksPath` hook + `diff.external` script → hardened diff neither fires the hook nor the external diff, diff text still produced (`vault/leak-guard.test.ts` + `checkout/checkout.test.ts`).
- [x] 3.4 Normal checkout create/resume still works; existing checkout suite green.

## 4. Validation (run 2026-12-13, this worktree)

- [x] 4.1 `npm run typecheck` → clean (exit 0). `npx oxlint --deny-warnings <6 changed files>` → 0 findings. `node scripts/check-boundaries.ts` → `boundary check: ok`.
- [x] 4.2 `cd packages/devweft && node --test src/checkout/*.test.ts src/controller/leak-guard.test.ts src/vault/leak-guard.test.ts` → **30 tests, 30 pass, 0 fail** (23 pre-existing + 7 new R-M03 cases).
- [x] 4.3 `openspec validate host-git-hardening --strict` → `Change 'host-git-hardening' is valid`.

> Note: ticking tasks and running 4.x is the worker's evidence; PROJECT-STATUS.md / SESSION-HANDOVER.md updates, commit, push and archive are architect-owned (WORKER-PROCEDURE) and intentionally excluded here.
