# Proposal: M8-01 L2 sealed sandbox runs

## Why

The living `worker-sandbox` spec requires L2 sealed runs to be offline,
read-only and homeless ("L2 sealed runs are offline and read-only";
ADR-022; PRD DW-022), and skill-intake already consumes L2 through
`SandboxBackend.run(spec, 'L2')` (`skills/sealed-scanner.ts`). The backend
still reports L2 unavailable ("L2 sealed runs land in a later task"),
so every sealed scan resolves `sandbox-unavailable` and is recorded
incomplete — honest, but the L2 capability does not exist yet. This
change implements it on Linux and macOS and keeps it honestly
unavailable on native Windows (L0 only, ADR-022).

## What Changes

- `packages/devweft/src/sandbox/index.ts`: L2 runs sealed on Linux
  (bubblewrap with `--unshare-net`, every listed path bound read-only,
  home as empty tmpfs, private tmpfs `/tmp`, cleared environment, same
  limits and whole-tree kill as L1) and on macOS (a sealed Seatbelt
  profile derived from the L1 profile: no `file-write*` except
  `/dev/null`, network never allowed, home never readable, L1 start-up
  rules kept). L2 is available only when the same platform's L1 trial
  probe passes; otherwise it is unavailable with the L1 reason. Labels
  and detail strings name the level honestly; `levels()` reports L2
  availability per platform. On Windows L2 stays unavailable with the
  native-Windows L0-only reason.
- Delta spec against `worker-sandbox`: the L2 requirement is extended
  with the per-platform mechanisms and probing; the level-detection
  requirement is extended to cover L2 probing. No scenario is removed;
  existing L2 scenarios keep their wording.
- Tests: Linux real tests (loopback blocked, workspace write refused,
  `$HOME` unreadable), darwin-guarded mirrors, macOS L2 profile text
  tests, injected-probe level tests, and a real-backend sealed-scanner
  test proving skill-intake requests L2.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `worker-sandbox`: L2 sealed available on Linux and macOS when the L1
  trial passes; L2 probed with reasons like L1; Windows unchanged.

## Impact

- Affected specs: `worker-sandbox` (delta only; living spec unchanged).
- Affected code: `packages/devweft/src/sandbox/**` only. Node built-ins
  only; no new packages. L0/L1 behaviour is unchanged.
- Affected PRD: DW-022 (sandboxed process starts; sealed runs for
  untrusted skills).

## Traceability

- PRD: DW-022.
- ADRs: ADR-022 (worker isolation), ADR-023 (OS support matrix),
  ADR-038 (integration-first).
- GitHub issue: #73 (M8-01).
- EXECUTION.md scenarios affected: none directly (sandbox is a mechanism
  under the task-execution scenario).

## Out of scope

- Windows L2 (native Windows stays L0 only). macOS resource-limit
  enforcement (unchanged from L1: reported unenforced). L2 egress
  allowlists (L2 is always offline). CI workflow changes (the architect
  proves macOS on CI). Skills that need to write or reach the network
  must use L1, never a weakened L2.

## Owner approval required

None. No new dependency, no ADR change, no spend, no install.
