# Proposal: Correct the repository-build install-free test claim

## Why

The living `repository-build` spec says the whole test suite runs on
Node 24 with no installed packages, but that is false for the
workspace as shipped: `packages/web` and `packages/website` need
React/Vite and `packages/devweft` needs Ink/React, so a bare fresh
clone skips dependency-backed tests (audit finding F3,
`docs/research/evidence/product-capability-audit-2026-12-12/FINDINGS.md`).
The install-free property is real only for the `packages/devweft`
core unit tests run directly with `node --test`; the spec must say
exactly that, split from the workspace packages that require
`npm ci`, so contributors and CI are not misled.

## What Changes

- `repository-build` Purpose: state the split — the
  `packages/devweft` core unit tests run install-free with
  `node --test`, while workspace packages (`web`, `website`,
  Ink/React surfaces) require `npm ci` first.
- RENAMED + MODIFIED requirement "Tests run on Node 24 with no installed packages"
  → "Core tests run on Node 24 with no installed packages" (OpenSpec
  `RENAMED` block, because archive refuses a bare rename):
  scoped to `packages/devweft/src/**/*.test.ts` (plus `scripts/*.test.ts`
  as the root `npm test` glob already includes) run directly with
  `node --test`; workspace packages' tests SHALL require `npm ci`.
  Scenarios: bare fresh-clone core run passes; bare workspace run
  without install skips dependency-backed tests rather than claiming
  a full pass; installed workspace run executes them.
- MODIFIED requirement "Typecheck runs without breaking install-free tests":
  its three scenarios restated against the same split (core tests
  install-free; workspace tests after install), prose otherwise
  unchanged.
- MODIFIED requirement "Lint runs as a CI gate": scenario "Tests stay
  install-free" restated as the core-tests install-free property
  (bare `npm test`/`npm run check` run the core suite without
  invoking oxlint); the lint gate itself is unchanged.
- MODIFIED requirement "CI runs the gates on every change": no gate
  weakened — CI still runs `npm ci` then `npm run check` (plus web
  and website test/build steps) on Node 24; scenarios clarified so
  the `npm ci` step is named as the install the workspace packages
  require. Requirement text otherwise unchanged.
- No other `repository-build` requirement changes; module-boundary,
  SEA, and asset-embedding requirements keep their current text.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `repository-build`: Purpose and the install-free test claim
  corrected — install-free scope is the `packages/devweft` core unit
  tests run directly with `node --test`; workspace packages (`web`,
  `website`, Ink/React) require `npm ci` before their tests run.
  CI gate requirement clarified to name `npm ci` then
  `npm run check` without weakening any gate.

## Impact

- Docs/spec only: this change adds
  `openspec/changes/audit-repository-build-install-claim/` (proposal,
  design, delta spec, tasks). The living
  `openspec/specs/repository-build/spec.md` is untouched by this
  task; the lead architect archives the change, which syncs the
  delta into the living spec.
- No product code, script, CI workflow, ADR, or status-file change.
  Root `npm test`/`npm run check` scripts already match the
  corrected claim (bare core runs pass; dependency-backed tests
  skip — verified bare in this worktree with Node 24:
  `packages/devweft/src/cli/about.test.ts` 10/10 pass,
  `packages/web/test/dashboard.test.ts` 14/14 pass with
  dependency-backed files skipping via `packages/web/test/deps.ts`).
- Alignment kept: ADR-016 (Node 24, TypeScript sources run
  directly), ADR-029 (two-package workspace), ADR-036 (OpenSpec
  workflow), ADR-039 (worker/task operations), DW-022 (professional
  quality gates). No ADR is contradicted; no new ADR needed.

## Out of scope

- Any change to product code, `scripts/*`, `.github/workflows/ci.yml`,
  ADRs, PROJECT-STATUS, SESSION-HANDOVER, or AGENTS.md.
- Making workspace tests run without installed packages, or removing
  dependency-backed tests/skips (FINDINGS F5 holes are other tasks).
- Editing the living spec directly (architect archives instead).
- Installing packages in this worktree or weakening any CI gate.

## Owner approval required

None. No new dependency, spend, install, ADR change, or GitHub
setting: the change corrects a spec claim to match the existing
lockfile, scripts, and CI behaviour.

## Traceability

- PRD: DW-022 (professional quality — standards, targeted testing,
  audit trail).
- ADRs: ADR-016 (Node 24 LTS; TypeScript run directly),
  ADR-029 (two-package npm workspace), ADR-036 (OpenSpec workflow),
  ADR-039 (development operations). ADR-028 (licence/release gates)
  cited in the CI requirement, unchanged.
- GitHub issue: none required (docs/spec correction) — `none yet`.
- EXECUTION.md scenarios: none (no EXECUTION.md in this repository).
- Evidence: `docs/research/evidence/product-capability-audit-2026-12-12/FINDINGS.md`
  F3 (defective install-free claim; bare-worktree `npm run check`
  skipped 48 dependency-backed tests) and its method note (bare
  core runs pass); living `openspec/specs/repository-build/spec.md`
  lines 4, 8–13, 30–47, 104–121, 49–56 (Purpose, install-free
  requirement and scenarios, CI `npm ci` step).
