# Design: M1-15 TypeScript typecheck to zero

## Context

Root `tsconfig.json` (ADR-016; M1-02, #55): `strict`,
`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
`erasableSyntaxOnly`, `verbatimModuleSyntax`, `allowImportingTsExtensions`,
`types: ["node"]`, TypeScript 7.0.2. ADR-028: CI runs
`openspec validate --all --strict` and the deterministic gates on every
pull request; the `typecheck` job was non-blocking only until the M1-02
baseline reached zero (`TYPECHECK-BASELINE.md`). Baseline drifted from 173
to a measured 220 errors at base `6088065` (2026-12-10), because feature
work landed while the gate stayed advisory.

## Approach

Fix errors module by module, running `npm run check` after each module
(incremental-implementation). Allowed fix classes, in order of preference:

1. **Narrowing** — guard clauses, `!== undefined` checks, early returns
   before index access (`noUncheckedIndexedAccess`, TS18048/TS2532).
2. **Exact-optional handling** — omit properties that may be `undefined`
   instead of assigning them (TS2379/TS2375), or widen the target type to
   `| undefined` where the property is genuinely optional-undefined in the
   contract (type declaration change only, no runtime change).
3. **Annotations** — explicit types on variables, parameters and return
   values where inference fails (TS7006-style implicit any, TS2322).
4. **Test-fixture typing** — complete fixture literals to satisfy the real
   types; `any` casts only in test fixtures with a one-line reason.
5. **Missing names / wrong imports** — resolve TS2304/TS2305/TS2459 by
   defining or importing the correct symbol (e.g. `SbomComponent` in
   `scripts/release.ts`: defined in `scripts/sbom.ts`, needs importing).

Forbidden: loosening `tsconfig` (no disabling `strict`,
`noUncheckedIndexedAccess` or `exactOptionalPropertyTypes`),
`@ts-ignore` / `@ts-expect-error` anywhere, `any` casts outside test
fixtures, runtime behaviour changes.

## Behaviour-change candidates (stop-and-list)

Where a type error's only fix would change runtime behaviour, the fix is
NOT applied; it is recorded here for the architect:

- (none — every fix applied was type-declaration-safe. Two narrowing
  guards were added whose failure branches are unreachable at runtime and
  therefore change no observable behaviour: `onboarding/onboarding.ts`
  (`if (outcome.op !== 'read-issues')` refuse guard) and the GitHub
  routes in `cli/serve.ts` (`outcome.ok && outcome.op === '...'` with an
  `'unexpected-op'` fallback). Both services echo the requested `op`, so
  the fallback never fires.
- `scripts/release.test.ts`: removed one stale fixture field (`source`
  on the SBOM input) — the input type is `{name, version, license}` only;
  the extra key was dead weight the type system correctly rejected.
- `scripts/ci-workflow.test.ts`: updated the guard test that asserted
  the old non-blocking typecheck state to assert the new blocking state
  (plus `npm run web:test` presence). The test encoded the pre-M1-15
  baseline, which this change retires.

## Parallel-worker files

`cli/serve.ts`, `api/api.ts`, `cli/index.ts` are being edited by parallel
feature workers. Edits there stay minimal and local to the erroring lines
(annotation/narrowing at the error site only), with no restructuring.

## CI changes

- Remove `continue-on-error: true` from the `typecheck` job and rename it
  from `typecheck (non-blocking until baseline is zero)` to `typecheck`.
- Add `npm run web:test` to the `check` job after `npm run web:build`
  (ADR-019 web UI; the build gate already runs).

## Verification

- `npx tsc --noEmit -p .` → 0 errors (the acceptance command).
- `npm run check` after each module and at the end: same test count as
  base (1242 tests; 4 opt-in skips), 0 failures.
- `openspec validate m1-15-typecheck-zero --strict` green.
- `TYPECHECK-BASELINE.md` updated to record zero errors and the date.

## Architect review (2026-12-10)

Reviewed the diff (71 files). Type-only, as required: `prop?: T | undefined` widenings, index guards in tests, narrowed CLI failure types. Casts left in source (Playwright module import, device seam records, sqlite row typing) do not change runtime values; the device seam returns a shallow copy of the same snapshot. The two added union fallbacks (onboarding issue import, GitHub routes) are unreachable and refuse rather than proceed. Reran: `tsc --noEmit` 0 errors; `npm run check` 1238 pass / 0 fail / 4 skipped (same as base); `web:test` 16 pass; `openspec validate --strict` valid. CI typecheck is now blocking.
