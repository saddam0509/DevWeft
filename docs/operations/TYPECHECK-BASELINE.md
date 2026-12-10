# Typecheck baseline (M1-02)

First `tsc --noEmit` run under TypeScript 7.0.2 with root `tsconfig.json`
(`strict`, `erasableSyntaxOnly`, `verbatimModuleSyntax`,
`allowImportingTsExtensions`, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `types: ["node"]`), Node 24.

- **Total errors: 0** (reached zero on 2026-12-10, M1-15, change
  `m1-15-typecheck-zero`: `npx tsc --noEmit -p .` exits 0). Fixes were
  type-level only — optional-property widening (`prop?: T | undefined`)
  under `exactOptionalPropertyTypes`, indexed-access guards (`!`,
  optional chaining) in tests, and two discriminated-union narrowings
  (`onboarding.ts`, `cli/serve.ts` GitHub routes) whose failure branches
  are unreachable at runtime. No runtime behaviour changed; `npm run
  check` stayed green at 1242 tests throughout (1238 pass, 4 skipped).
- `npm run typecheck` exits non-zero while any error remains; CI runs
  it as a **blocking** job since the baseline reached zero (M1-15 made
  the `typecheck` job `continue-on-error: false`).

The tables below are the historical M1-02 snapshot (Snapshot at base
`249c643`); they are kept for provenance only.

- Errors are **not** fixed by M1-02 (eight workers were editing
  `packages/devweft/src`); a follow-up task owns the fixes.
- Before `@types/node` was wired in, 867 of 1447 errors were TS2591
  ("Cannot find name 'node:…'"); the table below is the remainder:
  genuine strict-mode findings (exactOptionalPropertyTypes and
  noUncheckedIndexedAccess dominate).

## Errors per file

| Errors | File |
| ---: | --- |
| 18 | `packages/devweft/src/ranking/rank.test.ts` |
| 18 | `packages/devweft/src/cli/index.ts` |
| 10 | `packages/devweft/src/controller/reconcile.test.ts` |
| 9 | `packages/devweft/src/gateway/omniroute.ts` |
| 9 | `packages/devweft/src/browser/browser.test.ts` |
| 8 | `packages/devweft/src/models/overlay.ts` |
| 8 | `packages/devweft/src/cli/serve.ts` |
| 6 | `packages/devweft/src/execution/index.ts` |
| 6 | `packages/devweft/src/cli/skill.ts` |
| 5 | `packages/devweft/src/mcp/index.ts` |
| 5 | `packages/devweft/src/knowledge/search.test.ts` |
| 3 | `packages/devweft/src/skills/decisions.test.ts` |
| 3 | `packages/devweft/src/platform/doctor.test.ts` |
| 3 | `packages/devweft/src/gateway/omniroute.test.ts` |
| 3 | `packages/devweft/src/controller/harness.ts` |
| 3 | `packages/devweft/src/controller/controller.ts` |
| 3 | `packages/devweft/src/cli/remote.ts` |
| 3 | `packages/devweft/src/cli/onboard.ts` |
| 3 | `packages/devweft/src/cli/leader.ts` |
| 3 | `packages/devweft/src/cli/accounts.ts` |
| 3 | `packages/devweft/src/api/api.ts` |
| 3 | `packages/devweft/src/accounts/accounts.test.ts` |
| 2 | `packages/devweft/src/store/store.ts` |
| 2 | `packages/devweft/src/skills/registry.ts` |
| 2 | `packages/devweft/src/sandbox/index.ts` |
| 2 | `packages/devweft/src/models/resolve.ts` |
| 2 | `packages/devweft/src/models/eligible.test.ts` |
| 2 | `packages/devweft/src/leadership/leadership.test.ts` |
| 2 | `packages/devweft/src/knowledge/knowledge.test.ts` |
| 2 | `packages/devweft/src/cli/candidates.ts` |
| 1 | `scripts/release.test.ts` |
| 1 | `packages/devweft/src/onboarding/onboarding.ts` |
| 1 | `packages/devweft/src/leadership/leadership.ts` |
| 1 | `packages/devweft/src/knowledge/sync.ts` |
| 1 | `packages/devweft/src/knowledge/sync.test.ts` |
| 1 | `packages/devweft/src/knowledge/indexfile.test.ts` |
| 1 | `packages/devweft/src/knowledge/index.ts` |
| 1 | `packages/devweft/src/controller/reconcile.ts` |
| 1 | `packages/devweft/src/cli/skill.test.ts` |
| 1 | `packages/devweft/src/cli/serve.test.ts` |
| 1 | `packages/devweft/src/cli/serve-skills-registry.test.ts` |
| 1 | `packages/devweft/src/cli/serve-release-wiring.test.ts` |
| 1 | `packages/devweft/src/cli/serve-dispatch.test.ts` |
| 1 | `packages/devweft/src/cli/logs.ts` |
| 1 | `packages/devweft/src/cli/leader.test.ts` |
| 1 | `packages/devweft/src/cli/knowledge.ts` |
| 1 | `packages/devweft/src/cli/doctor.ts` |
| 1 | `packages/devweft/src/cli/client.ts` |
| 1 | `packages/devweft/src/cli/catalogue.ts` |
| 1 | `packages/devweft/src/cli/candidates.test.ts` |
| 1 | `packages/devweft/src/checkout/checkout.test.ts` |
| 1 | `packages/devweft/src/api/api.test.ts` |

## Errors by code

| Code | Count |
| --- | ---: |
| TS2379 | 51 |
| TS2339 | 43 |
| TS2375 | 21 |
| TS2532 | 17 |
| TS2345 | 11 |
| TS2322 | 10 |
| TS2412 | 4 |
| TS2353 | 4 |
| TS18048 | 3 |
| TS2367 | 2 |
| TS2741 | 1 |
| TS2739 | 1 |
| TS2552 | 1 |
| TS2459 | 1 |
| TS2365 | 1 |
| TS2352 | 1 |
| TS2305 | 1 |
| TS1064 | 1 |
