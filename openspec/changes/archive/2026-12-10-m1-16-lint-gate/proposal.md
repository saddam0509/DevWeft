# Proposal

## Why

M1-02 (#18) wired CI and typecheck but deferred linting until a tool was
approved (owner item OA-1; `CONTRIBUTING.md`: "Typecheck and lint are added
when their dependencies are approved"). M1-15 brought typecheck to zero and
made it blocking, so lint is the last unfinished M1-02 gate. The architect
chose oxlint (MIT, one package, no plugin tree) and approved it under the
owner's 2026-12-10 core rule (OA-1).

## What Changes

- Root devDependency, exact-pinned: `oxlint@1.97.0` (MIT). Dev-only; it is
  never a bundled runtime component and never appeared in the notices file
  (see design.md for the licence record).
- `npm run lint` runs oxlint with its default **correctness** rules only
  (no style rules) over `packages/*/src` and `scripts`, failing on any
  warning, so the exit code is a real gate. A committed `.oxlintrc.json`
  carries the gate intent and any false-positive rule exceptions, with a
  one-line reason per exception.
- CI: a `lint` step in the `check` job, after `npm run check` (the
  `typecheck` job already exists and is blocking; no new actions are
  pinned).
- Every reported correctness finding is fixed with the smallest
  behaviour-preserving change; no code is reformatted.
- Lint is its own script: `npm test` and `npm run check` do not invoke it,
  so tests stay install-free and need no installed package.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `repository-build`: adds one requirement, "Lint runs as a CI gate".
  Existing requirements (install-free tests, module boundaries, typecheck,
  the CI gates) are unchanged.

## Impact

- Files: `package.json`, `package-lock.json`, `.oxlintrc.json` (new),
  `.github/workflows/ci.yml` (lint step only), source/test files only where
  a lint finding requires a fix, `scripts/ci-workflow.test.ts` (asserts the
  lint step), this change folder.
- No runtime behaviour change; test count unchanged.
- No new action pins; no GitHub settings, secrets or tokens change.

## Traceability

- PRD: DW-022 (repository build/test gates).
- ADRs: ADR-016 (Node 24, strict TypeScript), ADR-028 (CI gates and
  dependency licence discipline), ADR-039 (worker operations), ADR-036
  (OpenSpec workflow).
- GitHub issue: #70 (follow-up from M1-02, #55).
- EXECUTION.md scenarios: none directly; this is the gate infrastructure
  the scenarios run behind.

## Out of scope

Style, pedantic, perf, restriction and nursery rules (no reformatting);
adding lint to `npm run check`; boundary-rule migration from
`scripts/check-boundaries.ts` to oxlint import rules; any runtime
behaviour change; new CI actions.

## Owner approval required

None beyond the architect's selection of oxlint under the 2026-12-10 core
rule (OA-1): one MIT devDependency, exact pin, no install scripts beyond
npm's own (`--ignore-scripts` used for the worker install).

## Acceptance criteria

1. `npm run lint` exits 0.
2. CI yaml runs `npm run lint` in the `check` job.
3. No behaviour change: test count unchanged (1424 tests, 1413 pass,
   11 skipped at base `c4935d3`).
4. `openspec validate m1-16-lint-gate --strict` green.
