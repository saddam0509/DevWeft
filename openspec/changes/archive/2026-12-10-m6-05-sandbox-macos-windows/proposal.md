# Proposal: M6-05 macOS and Windows sandbox backends and OS CI

## Why

The living `worker-sandbox` spec (DW-002; DW-009; DW-022; ADR-022, ADR-023)
requires L0 on every OS, L1 through Seatbelt on macOS, L0-only reduced
isolation on native Windows, refusal on unsupported versions, and honest
`doctor` reporting — but the M1-05 backend reports every level unavailable
off Linux, so macOS and Windows users get no worker sandbox at all and the
spec's interim requirement ("in this task") is now false. ADR-023 also
requires each OS claim to be CI-verified; no macOS or Windows CI job exists.

## What Changes

- `packages/devweft/src/sandbox/index.ts`: macOS gets L0 (cleared env, own
  process group, whole-group kill) and L1 through Seatbelt
  (`/usr/bin/sandbox-exec` with a generated deny-default profile: writes
  only in `writablePaths`, reads per `readOnlyPaths`, network denied unless
  `spec.network`). Windows gets L0 only, labelled reduced isolation, with
  whole-tree kill via `taskkill /T` through `node:child_process` only.
  Resource limits on macOS and Windows are reported unenforced in the
  handle detail, never dropped silently. Unsupported platforms (Windows
  below 10, macOS below 13.5, per ADR-023) report every level unavailable
  with the platform reason and start no process. Every branch stays
  testable on Linux through the injected `platform` option and injected
  command runners; real-OS checks are guarded by `process.platform` with
  skip reasons.
- `packages/devweft/src/cli/doctor.ts` (sandbox lines only): doctor names
  the ADR-023 platform tier, prints each level with its availability and
  reason, and lists the missing prerequisites (Seatbelt binary, `taskkill`).
- `.github/workflows/ci.yml`: new `sandbox-os` job — matrix of
  `macos-latest` and `windows-latest` (free hosted runners, ADR-023)
  running `npm ci` and the sandbox test suite only, actions pinned by the
  SHAs already in the file.
- Delta specs against `worker-sandbox`: the interim all-unavailable
  requirement is removed and replaced by macOS L0/L1, Windows L0 and
  unsupported-platform refusal requirements; the level-detection
  requirement is extended to the Seatbelt and `taskkill` probes.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `worker-sandbox`: macOS L0/L1, Windows L0 reduced isolation, unsupported
  platform refusal, and probed level detection for Seatbelt/`taskkill`.

## Impact

- Affected specs: `worker-sandbox` (delta only; living spec unchanged).
- Affected code: `packages/devweft/src/sandbox/**`,
  `packages/devweft/src/cli/doctor.ts` (sandbox lines only),
  `.github/workflows/ci.yml` (new job only). Node built-ins only; no new
  packages. The Linux backend is not weakened.
- Affected PRD: DW-002 (honest per-OS support), DW-009 (isolated task
  execution), DW-022 (sandboxed process starts).

## Traceability

- PRD: DW-002, DW-009, DW-022.
- ADRs: ADR-022 (worker isolation), ADR-023 (OS support matrix), ADR-038
  (integration-first), ADR-039 (development operations).
- GitHub issue: #67 (M6-05).
- EXECUTION.md scenarios affected: none directly (sandbox is a mechanism
  under the task-execution scenario).

## Out of scope

- L2 sealed runs on any OS (later task; still reported unavailable with
  reason). Job Objects via native FFI (no packages; `taskkill /T` is the
  whole-tree kill). WSL2 opt-in launch mechanics (reported as a future
  opt-in, not implemented). macOS resource-limit enforcement (reported
  unenforced). Per-adapter matrix generation (ADR-023, later).

## Owner approval required

None. No new dependency, no ADR change, no spend, no install. GitHub
Actions hosted runners are free for this public repository (ADR-023).
