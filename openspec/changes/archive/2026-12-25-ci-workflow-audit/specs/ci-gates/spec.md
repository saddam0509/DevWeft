## ADDED Requirements

### Requirement: Workflow security audit is a named CI gate

CI SHALL include a job named `workflow-audit` that runs a pinned zizmor
version over `.github/workflows/` and fails on any finding of medium or higher
severity. The job SHALL use only a read-only token and add no third-party
action (DW-022, DW-024; ADR-028 owner approval OA-49).

#### Scenario: A risky workflow change fails CI

- **WHEN** a change adds an `actions/checkout` step without `persist-credentials: false`
- **THEN** the `workflow-audit` job SHALL report a medium finding
- **AND** the job SHALL fail

#### Scenario: Clean workflows pass

- **WHEN** the workflows have no medium or higher findings
- **THEN** the `workflow-audit` job SHALL pass

### Requirement: Workflows do not keep credentials or caches they do not need

Every `actions/checkout` step SHALL set `persist-credentials: false`, and the
tag-driven release workflow SHALL build without restoring a dependency cache.

#### Scenario: Release artefacts are built from a clean install

- **WHEN** the release workflow runs for a tag
- **THEN** dependencies SHALL be installed with `npm ci` without a restored cache
