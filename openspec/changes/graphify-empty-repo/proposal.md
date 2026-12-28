# Proposal — graphify-empty-repo

## Why

Registering a new or empty project (no code files yet) records `quality-warning: graphify build failed: ... No code files found - nothing to rebuild.` `graphify update .` exits non-zero when there is nothing to index, and DevWeft treats any non-zero exit as a failure. Nothing failed; the warning misleads (seen live on Windows, 2026-12-28; the behaviour is the same on Linux and macOS).

## What changes

- `buildGraph` (`execution/quality-tools.ts`) treats graphify's "No code files found" result as success with no graph, so no warning is recorded. Every other non-zero exit is still a failure and is still recorded.

## Out of scope

- Changing graphify itself; retrying the build once code appears (the next registration-time or quality refresh already rebuilds).

## Traceability

- PRD: DW-022, DW-023. ADR: ADR-037 (Graphify and skills). GitHub issue: none yet. EXECUTION.md: project registration scenarios.

## Owner approval

None required.
