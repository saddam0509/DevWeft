## Why

M1-01 shipped the repository scaffold with no CI and no typecheck: tests ran only where a contributor remembered to run them locally, and `tsc` was deferred pending owner approval OA-1. OA-1 and OA-2 are now approved under the owner's 2026-12-10 core rule, DEVELOPMENT-PLAN row M1-02 is the next gate, and GitHub #55 tracks it. Without CI, the licence gate, secret scan and spec validation in ADR-028 have no enforcement point.

## What Changes

- Root devDependencies, exact-pinned: `typescript@7.0.2` (Apache-2.0) for `tsc --noEmit` and `@types/node@24.19.4` (MIT) so `node:` imports typecheck; installed only in this worktree with `--ignore-scripts`.
- `npm run typecheck` runs `tsc --noEmit` over the existing root `tsconfig.json` (M1-01) when TypeScript is installed, and prints a skip message with exit 0 when it is not, so install-free `npm test`/`npm run check` are unchanged.
- `docs/operations/TYPECHECK-BASELINE.md`: the error count per file from the first typecheck run. Type errors in `packages/devweft/src` are **not** fixed here (eight workers are editing those sources; a follow-up task fixes them).
- `.github/workflows/ci.yml` on `pull_request` and `push` to `docs/foundation`: Node 24, `npm ci`, `npm run check`, the licence check (`node scripts/release.ts check`), a secret scan, `openspec validate --all --strict` pinned to OpenSpec 1.16.1, and typecheck as a non-blocking job until the baseline reaches zero. Only `actions/checkout` and `actions/setup-node`, pinned by commit SHA; no secrets, no paid runners.
- `scripts/secret-scan.ts` (zero dependencies, Node built-ins only) plus its `node:test` suite: flags private keys, common token formats and committed `.env` files, reporting file, line and rule without ever printing the matched secret.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `repository-build`: adds requirements for the typecheck script, the CI gates and the secret scan. The existing requirements (install-free tests, module boundaries) are unchanged.
- `third-party-transparency`: no requirement text changes. This change wires the existing licence gate (`scripts/release.ts check`, ADR-028 allowlist scenarios already specified) into CI; see the design for the scenario map and deferrals.

## Impact

- Affected files: `package.json`, `package-lock.json` (new), `tsconfig.json` (verified, unchanged unless the first run proves otherwise), `.github/workflows/ci.yml` (new), `scripts/secret-scan.ts` and `scripts/secret-scan.test.ts` (new), `scripts/ci-workflow.test.ts` and `scripts/typecheck.test.ts` (new), `docs/operations/TYPECHECK-BASELINE.md` (new), this change folder. No files under `packages/devweft/src` change.
- Dependencies: `typescript@7.0.2` (Apache-2.0, dev-only), `@types/node@24.19.4` (MIT, dev-only); OpenSpec 1.16.1 (MIT, `@fission-ai/openspec`) is invoked pinned by version in CI only and is not added to the lockfile. Both are publishable under the ADR-028 allowlist; neither becomes a bundled (runtime) component because both are dev-only.
- GitHub: enabling Actions on the public repository (OA-2, approved). No repository settings, rulesets, secrets or tokens change (OA-4 stays open).

## Traceability

- PRD: DW-022 (repository build/test gates), DW-001 (licence transparency).
- ADRs: ADR-016 (Node 24, strict TypeScript), ADR-023 (OS matrix considered), ADR-028 (CI validation gates: typecheck, tests, secret scan, licence check), ADR-029 (source layout), ADR-036 (OpenSpec workflow), ADR-039 (worker operations).
- GitHub: #55. Owner actions OA-1, OA-2 (approved 2026-12-10 under the core rule).
- EXECUTION.md: no acceptance scenario changes; this is the gate infrastructure the scenarios run behind.

## Out of scope

- Fixing the type errors the baseline records (follow-up task once the parallel source edits land).
- Lint tooling (OA-1 approves `typescript` only; lint deferred until a tool is chosen).
- Implementing the ADR-028 licence-allowlist refusal inside `scripts/release.ts` (the existing notices-freshness gate is wired into CI here; allowlist refusal is deferred, see design).
- Branch rulesets, required status checks and tokens (OA-4, owner-held).
