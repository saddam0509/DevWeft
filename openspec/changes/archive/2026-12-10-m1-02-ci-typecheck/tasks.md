# Tasks: CI and typecheck (M1-02)

Worker skills: test-driven-development, security-and-hardening, api-and-interface-design, openspec-propose, openspec-apply-change.
Covers DEVELOPMENT-PLAN row M1-02 and GitHub #55; capabilities `repository-build` (ADDED requirements) and `third-party-transparency` (MODIFIED: existing licence-gate requirement copied verbatim plus one CI scenario). Scenario → test mapping lives in `design.md`.

## Approval and dependencies

- [x] Owner approval recorded: OA-1 (typescript exact pin) and OA-2 (GitHub Actions, free tier) approved 2026-12-10 under the core rule (`docs/operations/OWNER-ACTIONS.md`). Base verified: `249c643` on `task/m1-02-ci-typecheck`.

## Implementation and evidence

- [x] Root devDependencies exact-pinned in this worktree with `--ignore-scripts`: `typescript@7.0.2` (Apache-2.0) and `@types/node@24.19.4` (MIT); `package-lock.json` committed. `tsconfig.json` gains only `"types": ["node"]` (verified by a real `tsc --noEmit` run: TS 7.0.2 accepts every M1-01 option; without node types the run reports 867 TS2591 errors).
- [x] `scripts/typecheck.ts` + `scripts/typecheck.test.ts` (tests first, `node:test`): runs `tsc --noEmit` when installed (propagates exit code), skips cleanly with exit 0 and an `npm install` hint when absent. `npm run typecheck` wired in `package.json`; `npm test`/`npm run check` untouched so install-free tests still pass.
- [x] `scripts/secret-scan.ts` + `scripts/secret-scan.test.ts` (tests first): zero-dependency scan for private keys, AWS/GitHub/Slack/JWT/bearer/generic-assignment secrets and committed `.env` files; findings name file, line and rule, never the value; `.git`/`node_modules`/`graphify-out` and the scanner's own fixtures excluded.
- [x] `.github/workflows/ci.yml` + `scripts/ci-workflow.test.ts`: triggers on `pull_request` and `push` to `docs/foundation`; Node 24, `npm ci`, `npm run check`, licence gate (`node scripts/release.ts check`), secret scan, and `openspec validate --all --strict` pinned to `@fission-ai/openspec@1.16.1`; typecheck job `continue-on-error: true` until the baseline is zero. Only `actions/checkout` and `actions/setup-node`, pinned by commit SHA; `contents: read`; no secrets, no paid runners.
- [x] `docs/operations/TYPECHECK-BASELINE.md`: first-run error count per file (173 errors, 52 files at base `249c643`) with code histogram. No `packages/devweft/src` files edited.
- [x] Run targeted tests, then `npm run check`, `node scripts/secret-scan.ts`, `node scripts/release.ts check` and `openspec validate m1-02-ci-typecheck --strict`; tick this list except the architect item.
- [x] Lead architect reviews, archives and updates status.
