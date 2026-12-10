# Tasks: M6-05 macOS and Windows sandbox backends and OS CI

All code under `packages/devweft/src/sandbox/`; OpenSpec under
`openspec/changes/m6-05-sandbox-macos-windows/`. Node built-ins only; erasable
TypeScript; relative imports with `.ts`; other modules only via their
`index.ts`. Files allowed: `packages/devweft/src/sandbox/**`,
`packages/devweft/src/cli/doctor.ts` (sandbox lines only),
`.github/workflows/ci.yml` (new job only), this change folder.

- [x] 1. Write failing tests first (`node:test`, `*.test.ts` next to code)
  covering every macOS/Windows scenario in `worker-sandbox`: injected-platform
  levels (macOS L0/L1 probed, Windows L0-only labelled, L2 unavailable),
  Seatbelt profile text (deny default, allowed paths only, network line,
  escaping), `taskkill /T` tree-kill argv, unenforced-limits detail,
  unavailable-level handles, unsupported refusal (injected release/arch);
  real-OS tests guarded by `process.platform` with skip reasons. Replace the
  M1-05 interim test (`win32`/`darwin` all-unavailable).
  Files: `packages/devweft/src/sandbox/sandbox.test.ts`,
  `packages/devweft/src/sandbox/seatbelt.test.ts`.
  Proves: `node --test "packages/devweft/src/sandbox/*.test.ts"` fails RED
  before implementation (new exports/behaviour missing).
  Result: RED confirmed (`SyntaxError: does not provide an export named
  'seatbeltProfile'`), then GREEN 35 pass / 5 skipped (real-OS guards).
- [x] 2. Implement macOS L0 + Seatbelt L1 and Windows L0 in
  `packages/devweft/src/sandbox/index.ts` (exported pure `seatbeltProfile(spec)`;
  injected `seatbeltTrial`, `treeKill`, `release`, `arch`; ADR-023 unsupported
  gate mirroring `platform/doctor.ts`). Never weaken the Linux backend.
  Proves: task 1 tests pass GREEN on Linux; `npm run check` passes.
  Result: Linux bwrap/systemd/prlimit code paths unchanged in the diff;
  35 pass / 5 skipped in the sandbox suite.
- [x] 3. Doctor sandbox lines in `packages/devweft/src/cli/doctor.ts` (sandbox
  lines only): platform tier line, per-level availability with reasons,
  missing-prerequisite names (`bwrap`, `sandbox-exec`, `taskkill`); JSON
  gains `platformTier`, existing fields unchanged. Unsupported refusal path
  unchanged (exit 1).
  Proves: `doctor` text/JSON tests in `sandbox.test.ts` (injected platform via
  exported helpers) plus existing CLI doctor tests stay green.
  Result: smoke run prints `tier: Tier 1 (linux)` + prerequisites; full
  suite green (see task 5).
- [x] 4. CI job `sandbox-os` in `.github/workflows/ci.yml` (new job only):
  matrix `macos-latest` + `windows-latest`, `fail-fast: false`, actions pinned
  by the SHAs already in the file, steps `npm ci` then the sandbox suite.
  NOTE: the literal `node --test packages/devweft/src/sandbox/` fails on
  Node 24 here (`ERR_MODULE_NOT_FOUND`, directory treated as a module);
  the job uses the equivalent quoted glob
  `node --test "packages/devweft/src/sandbox/*.test.ts"`.
  Proves: YAML parses; local equivalent command passes.
  Result: YAML parses (`python yaml.safe_load` ok); diff adds the job only,
  actions pinned by the file's existing SHAs.
- [x] 5. Gates: `npx tsc --noEmit -p .` 0 errors; `npm run check` green (also
  with `CI=true`); `openspec validate m6-05-sandbox-macos-windows --strict`
  green. Tick tasks with results.
  Result: `tsc` exit 0; `npm run check` 1426 pass / 0 fail / 9 skipped,
  identical with `CI=true`; openspec strict "is valid"; boundary check ok.
- [x] 6. Lead architect reviews, archives and updates status.

## Scenario coverage (living `worker-sandbox` spec)

| Scenario | Coverage |
|---|---|
| L0 components present on Linux and macOS | Linux: existing. macOS: injected levels + real-OS group-kill test (guarded). |
| L0 components present on Windows | Injected `taskkill /T` argv test + real-OS tree-kill test (guarded). |
| L1 macOS worker is confined | Profile-text tests (deny default, allowed paths only) + real-OS confinement test (guarded, runs in `sandbox-os` CI). |
| L1 sandbox dies with its parent (macOS) | DEFERRED: Seatbelt has no die-with-parent; `stop()` group-kill is the contract. Parent-death on macOS recorded as unknown pending CI evidence; never claimed. |
| L1 worker reaches the network (macOS) | Profile network-line tests + real-OS loopback test (guarded). |
| Native Windows reports reduced isolation | Injected levels test (L0 only, label). |
| WSL2 opt-in restores L1 | DEFERRED by task scope: WSL2 launch mechanics are out of scope; L1 reason names the opt-in WSL2 future path. No test claims WSL2 availability. |
| Unsupported Windows version is refused | Injected release/arch levels test + doctor assertion. |
| doctor lists levels and reasons / tier and level reached | Doctor helper tests (injected platform) + existing CLI doctor tests. |
| Unsupported platform is refused by doctor | Existing platform gate (unchanged) + sandbox-gate mirror test vs `Platform.doctor()`. |
| Level detection probed (Seatbelt/taskkill probes) | Injected-probe levels tests. |
