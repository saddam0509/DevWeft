# Tasks

## 1. Draft the change (this task, IMPL-AUDIT-02)

- [x] 1.1 Claim Agent Manager task `27ae1dbc` (IMPL-AUDIT-02) and reset the worktree to `origin/docs/foundation` (≥ `3e31d5e`); no commit or push.
- [x] 1.2 Graphify read-only exploration: `graphify query "repository-build tests install packages"` and `graphify section "openspec/specs/repository-build/spec.md::repository-build Specification"` before reading sources; verify graph findings against `openspec/specs/repository-build/spec.md`, root and package `package.json` files, `.github/workflows/ci.yml`, and `docs/research/evidence/product-capability-audit-2026-12-12/FINDINGS.md` F3.
- [x] 1.3 Bare-worktree evidence (no `node_modules`, no installs): direct `node --test` core run passes install-free (`packages/devweft/src/cli/about.test.ts` 10/10); web test run shows dependency-backed files skipping via `packages/web/test/deps.ts` (`packages/web/test/dashboard.test.ts` 14/14 pass) — confirming the split the delta states.
- [x] 1.4 Create `proposal.md`: Why (FINDINGS F3 defective claim), What Changes (Purpose + four MODIFIED requirements), Modified Capabilities (`repository-build`), Impact (docs/spec only), Out of scope, Owner approval (none), Traceability (DW-022; ADR-016/028/029/036/039; GitHub none yet; EXECUTION.md none).
- [x] 1.5 Create `specs/repository-build/spec.md` delta: RENAMED + MODIFIED "Core tests run on Node 24 with no installed packages" (bare core pass / bare workspace skip / `npm ci` full-run scenarios; original "Fresh clone runs the tests" scenario name kept), RENAMED + MODIFIED typecheck requirement (scenarios restated on the split; original scenario names kept), MODIFIED CI requirement (`npm ci` then `npm run check` ordering; no gate weakened), MODIFIED lint requirement (core-tests install-free scenario under the original "Tests stay install-free" name); each requirement text ≤500 chars, citing ADR/DW ids, no prose under requirements. Living `openspec/specs/repository-build/spec.md` untouched.
- [x] 1.6 Create `design.md`: MODIFIED-not-replaced decision, Purpose-in-delta rationale with precedent, CI ordering-only change, risks (archive Purpose sync; over-reading; ADR-023 platform parity), no migration.
- [x] 1.7 Verify scope: `git status` shows only `openspec/changes/audit-repository-build-install-claim/`; living specs, ADRs, scripts, CI, and product code untouched; uncommitted for architect archive.

## 2. Validate

- [x] 2.1 Run `openspec validate audit-repository-build-install-claim --strict` from the worktree root; result: `Change 'audit-repository-build-install-claim' is valid` (no archive-refusal info after converting both renames to RENAMED blocks and restoring original scenario names). (Proves: delta structure, requirement/scenario formats, pinned-version gate intact.)
- [x] 2.2 Run `openspec validate --all --strict`; result: `Totals: 46 passed, 0 failed (46 items)`. (Proves: no living spec broken by the draft.)
- [x] 2.3 Re-run the bare evidence commands from 1.3 unchanged to confirm the delta text still matches behaviour; no `npm ci`/`npm install` performed.

## 3. Archive (lead architect)

- [x] 3.1 Review the change against proposal/design/delta and ADR-016/029/036/039 alignment; confirm no CI gate weakened.
- [x] 3.2 Archive via the OpenSpec workflow so the delta Purpose and MODIFIED requirements sync into `openspec/specs/repository-build/spec.md`; confirm the living Purpose no longer claims the whole suite is install-free.
- [x] 3.3 Re-run `openspec validate --all --strict` clean after archive; update PROJECT-STATUS.md / SESSION-HANDOVER.md and refresh Graphify at integration (architect-owned, outside this task's files).
