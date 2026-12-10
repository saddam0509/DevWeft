# Proposal: M1-15 TypeScript typecheck to zero

## Why

M1-02 (ADR-016, ADR-028) wired a strict root `tsconfig.json`
(`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
TypeScript 7.0.2) and recorded a baseline of 173 errors; it has since
drifted to 220 errors across the workspace, and CI runs the `typecheck`
job non-blocking (`continue-on-error`) until the baseline reaches zero.
The errors are genuine strict-mode findings — the runtime works because
Node strips types without checking them. Fixing them type-level only,
module by module, makes the strict contract real and lets CI block on
regressions; the web UI build already runs in CI but its tests do not.

## What Changes

- Fix all 220 `tsc --noEmit` errors with type-level changes only:
  annotations, narrowing, exact-optional-property handling and
  test-fixture typing. No runtime behaviour change; where a fix would
  change behaviour, it is listed in `design.md` instead of applied.
- The CI `typecheck` job becomes blocking (`continue-on-error` removed).
- `npm run web:test` is added to the CI `check` job (`web:build` already
  runs there).
- `docs/operations/TYPECHECK-BASELINE.md` is updated to record zero errors
  and the date.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- (none) — `skip_specs: true`: no behaviour change. Every requirement of
  the living specs already exists; this change makes the strict
  TypeScript contract (ADR-016) hold over the code that implements them.

## Impact

- `packages/devweft/src/**/*.ts` and `scripts/*.ts`: type-level fixes only,
  minimal and local to erroring lines in `cli/serve.ts`, `api/api.ts` and
  `cli/index.ts` (parallel feature workers edit those files).
- `.github/workflows/ci.yml`: blocking `typecheck` job; `web:test` in the
  `check` job.
- `docs/operations/TYPECHECK-BASELINE.md`: zero-errors record.
- No new dependency, no `tsconfig` loosening, no `@ts-ignore` /
  `@ts-expect-error` / `any` casts except test fixtures with a reason.

## Traceability

- PRD: DW-001 (code quality and deterministic checks; see PRD §6 if
  amended by the architect — the config authority cites ADR-016 directly).
- ADRs: ADR-016 (strict TypeScript, Node 24), ADR-028 (CI gates and
  dependency licence discipline), ADR-017 (single-writer store — untouched).
- GitHub issue: #60 (follow-up from M1-02, #55).
- EXECUTION.md scenarios: none directly; supports the deterministic
  quality gates.

## Out of scope

Any runtime behaviour change, `tsconfig` loosening, new dependencies,
refactors beyond what a type error requires, and edits to parallel
workers' feature code beyond the erroring lines.

## Owner approval required

None: no new dependency, ADR change, spend, install or GitHub setting.

## Acceptance criteria

1. `npx tsc --noEmit -p .` reports 0 errors.
2. `npm run check` green with the same test count as the base (1242 tests,
   4 opt-in skips).
3. CI yaml has no `continue-on-error` on the `typecheck` job and runs
   `npm run web:test` in the `check` job.
4. `openspec validate m1-15-typecheck-zero --strict` green.
