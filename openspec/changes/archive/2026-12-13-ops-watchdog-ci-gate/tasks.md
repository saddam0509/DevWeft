# Tasks

## 1. CI gate

- [x] 1.1 Add a dedicated `watchdog` job to `.github/workflows/ci.yml`:
      `ubuntu-latest`, SHA-pinned `actions/checkout` only, step
      `python3 -m unittest scripts.ops.test_devweft_watchdog` using the
      runner's preinstalled python3 (see design Decision 2 — a
      `setup-python` step breaks the out-of-scope `ci-workflow.test.ts`
      allowlist). No Node/npm, no secrets, no `pull_request_target`.
      Verify: YAML parses; local run of the same command green.
- [x] 1.2 Local evidence: `python3 -m unittest scripts.ops.test_devweft_watchdog`
      on base `3e31d5e` (Python 3.14.4) → **195 tests OK** in ~3.5 s
      (also green via the file-path form `scripts/ops/test_devweft_watchdog.py`).

## 2. Validation

- [x] 2.1 `openspec validate ops-watchdog-ci-gate --strict` clean.
- [x] 2.2 `node --test scripts/ci-workflow.test.ts` green (6/6) with the final
      checkout-only job shape.

## Notes

- Files touched only: `.github/workflows/ci.yml`,
  `openspec/changes/ops-watchdog-ci-gate/**`. No watchdog code/test edits;
  no living-spec, ADR, status, or handover edits; no docs edit (no existing
  ops doc lists CI jobs — see design Decision 4).
- Result (IMPL worker, IMPL-AUDIT-04): watchdog job added; 195 tests pass
  locally; `openspec validate ops-watchdog-ci-gate --strict` valid;
  `ci-workflow.test.ts` 6/6 green. No commit/push (per task).
