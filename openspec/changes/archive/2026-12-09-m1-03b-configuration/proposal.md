# Proposal

## Why

ADR-031 fixed how configuration works (JSON files, published schema, precedence, tighten-only project files), but `packages/devweft/src/config/` does not exist yet and the archived design left three mechanics open: the trust-setting inventory with wider directions (OQ2), the widening-approval storage shape (OQ1), and the published `$schema` identifier (OQ11). Every M1 module reads settings through `Config`, so the module must land now, with those questions settled in this change.

## What Changes

- New `packages/devweft/src/config/` module (the `Config` port, ADR-029): JSON user file plus optional repository project file, file paths passed in by the caller (the platform module is wired in by M1-11).
- Hand-written schema validator (Node built-ins only, no dependency) rejecting unknown keys, invalid values, a missing or wrong `"$schema"`, and secret / remote-access / runtime-state keys, with errors naming the file and key path.
- Resolution with precedence defaults < user < project < one-invocation flags; project files only tighten trust settings (runners, egress, budget ceiling, approval mode, spend policy, preset — wider direction declared per key in the published schema). Widening project values are ignored and reported via `ignoredWidening`, effective only when an injected approver bound to (project, hash of widening values) approves.
- Validate-before-write `set`/`unset` functions used by every writer; a rejected write leaves the target file byte-identical.
- A published JSON Schema document exported by the module, declaring every M1 key, its default, and the wider direction of every trust setting.

## Capabilities

### Modified Capabilities

- `configuration`: fulfils the existing requirements with an implementation and adds one requirement settling the M1 key inventory, defaults, wider directions and hash-bound approval mechanics. No existing requirement text changes.

## Impact

- New module `packages/devweft/src/config/` (`index.ts` port, schema, validator, resolver, writers, `node:test` suites). No other module is touched; no dependency is added; no network calls.
- Downstream consumers import only `src/config/index.ts` (ADR-029 boundary check).

## Traceability

- PRD: DW-022 (professional quality), DW-023 (cost and privacy: no secrets in files, no widening without approval).
- ADRs: ADR-031 (primary), ADR-038, ADR-039 (worker procedure).
- GitHub issue: #19.
- EXECUTION.md scenarios: 5 (project settings never leak across projects), 9 (same roots resolve the same way on restart). Scenario 4 (free-only fails closed) is supported by the `spendPolicy` default.

## Out of scope

- The `devweft config get|set|unset [--project]` CLI commands and their rendering (M1-11).
- The web UI settings surface (M5); it must later use this same module path.
- Platform path resolution — file paths are parameters here; M1-11 wires `Platform.paths()`.
- The approval store and approval flow: this module computes the (project, hash) binding and consults an injected approver; the store that records approvals lands with its owning module.

## Owner approval required

None: no new dependency, ADR change, spend, install, or GitHub settings change.
