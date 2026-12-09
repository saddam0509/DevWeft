# Proposal

## Why

M1-03a implements the Platform module (GitHub #19) from the living `platform` spec (ADR-032, ADR-035): per-OS data roots resolved in one place, user-only folder creation, and the doctor registry/report plus outbound-destination registry that the `devweft doctor` CLI (M1-11) will render. The archived `config-platform-logging` design left mechanics open (its Q5, Q6, Q9, Q10); this change settles them for the platform module without contradicting any accepted ADR.

## What Changes

- New module `packages/devweft/src/platform/` (ADR-029 layout): `Platform.paths()` resolving `<config>`, `<data>`, `<logs>`, `<cache>` for Linux/macOS/Windows from injected platform, env and home values so every OS is unit-testable on Linux; `DEVWEFT_HOME`/`--home` single-folder override; absolute-only XDG.
- `Platform.ensureRoots(roots)` creating the four roots user-only (0700 on POSIX), idempotent, with `<cache>` recreatable empty after deletion.
- Doctor registry: `Platform.registerDoctorCheck(check)` and `Platform.doctor(input)` returning a report of paths, warnings, check results and outbound destinations; `Platform.registerOutboundDestination(destination)` registry (ADR-035).
- ADR-023 support gate inside `doctor()`: unsupported platforms are refused rather than reported as passing.
- **`platform` capability modified:** mechanics settled (injected inputs, relative/empty override handling, report shape, registry semantics, warning probes).

## Impact

- New code only under `packages/devweft/src/platform/**`, Node built-ins only, no network calls (ADR-032, ADR-035).
- Consumed later by M1-11 (`devweft doctor` command and rendering, `--home` flag parsing) and by every module needing a data root.

## Traceability

- PRD: DW-002 (cross-platform data roots, doctor warnings), DW-023 (no telemetry; outbound destinations listed), DW-022 (no-dependency requirement in the living spec).
- ADRs: ADR-032, ADR-035, ADR-023, ADR-038, ADR-039.
- GitHub issue: #19.
- EXECUTION.md scenarios: 9 (restart resolves the same roots).

## Out of scope

- The `devweft doctor` CLI command and its rendering, `--home` flag parsing, and passing repository paths to doctor (M1-11).
- Network checks beyond the injected probe seam (no network calls of any kind in this module).
- Windows owner-only ACL enforcement (see design D3; deferred with reason, not silently dropped).

## Owner approval required

None: no new dependency, ADR change, spending, install or GitHub setting.

## Acceptance criteria

1. Every `platform` requirement scenario that does not need the CLI is covered by a `node:test` test; CLI-only scenarios are listed in the design as deferred to M1-11.
2. Path resolution is pure given injected platform/env/home values and identical across calls ("restart").
3. `npm run check` and `openspec validate m1-03a-platform --strict` pass.
