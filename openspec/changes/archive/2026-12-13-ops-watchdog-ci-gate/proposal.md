# Proposal

## Why

The deterministic, zero-token watchdog unit suite (`scripts/ops/test_devweft_watchdog.py`,
195 tests) is not run by CI, so a quota/failover regression in the architect-lease
watchdog can land unnoticed (audit FINDINGS F5(a), IMPL-AUDIT-04). The suite already
runs green locally in ~4 s with no network, AI, or paid services; CI must gate it.

## What Changes

- Add a dedicated lightweight `watchdog` job to `.github/workflows/ci.yml` that runs
  `python3 -m unittest scripts.ops.test_devweft_watchdog` on `ubuntu-latest`
  without Node/npm, secrets, or paid services.
- No change to watchdog behaviour, OmniRoute/DSH/provider config, or sandboxing.

## Capabilities

### New Capabilities
- `ci-gates`: CI jobs that gate deterministic test suites (watchdog unittest suite today).

### Modified Capabilities
- `development-architect-lease`: a requirement that the watchdog's deterministic
  unittest suite runs as a named CI gate.

## Impact

- `.github/workflows/ci.yml`: one new `watchdog` job (checkout + setup-python + unittest).
- `openspec/changes/ops-watchdog-ci-gate/**`: this change's proposal, delta specs, design, tasks.
- No new dependency beyond the standard-library-only suite plus `actions/setup-python`
  (SHA-pinned, like the existing actions); no spend, secrets, or protected settings.

## Traceability

- PRD: DW-024 (Observability and control — quotas, stalled-work detection),
  DW-022 (Professional quality — targeted testing, security gates),
  DW-023 (Cost and privacy — no unexpected spend), DW-013 (deterministic, token-free checks).
- ADR: ADR-040 (architect failover / watchdog lease), ADR-036 (OpenSpec workflow),
  ADR-028 (CI gate runs `openspec validate --all --strict`; licence review for dependencies).
- GitHub issue: none yet (IMPL-AUDIT-04, audit FINDINGS F5(a); MATRIX row 3).
- EXECUTION.md scenarios: none affected — CI gating only; watchdog logic unchanged.

## Out of scope

- Any change to `scripts/ops/devweft_watchdog.py` or its tests.
- OmniRoute/DSH/provider configuration; sandboxing changes.
- Living-spec sync, ADR edits, PROJECT-STATUS/SESSION-HANDOVER updates (architect-owned).

## Owner approval

None required. The job uses the already-approved public GitHub Actions minutes
(OA-2), no new paid service, dependency licence review beyond the SHA-pinned
official action already used in this workflow, or protected GitHub setting.
