# Proposal

## Why

The owner approved zizmor (MIT) on 2026-12-25 to audit DevWeft's own GitHub
Actions workflows (ADR-028 dependency rule: owner-approved CI tool, not a
runtime dependency). A first local run (zizmor 1.33.1) found 9 issues: every
`actions/checkout` keeps the job token in `.git/config` although no job pushes,
and the tag-driven release job restores an npm cache, which a poisoned cache
could abuse to tamper with release artefacts.

## What Changes

- Every checkout sets `persist-credentials: false`.
- The release workflow builds without a dependency cache.
- A new CI job `workflow-audit` runs zizmor (pinned version) on
  `.github/workflows/` and fails on medium or higher findings.

## Impact

- `.github/workflows/ci.yml`, `.github/workflows/release.yml`; no product code.
- Release builds are slower (no npm cache); acceptable for tag builds.
- Traceability: DW-022/DW-024 (CI gates), ADR-028 (dependencies, owner OK
  recorded as OA-49), ADR-036 (OpenSpec).
