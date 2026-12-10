# Tasks: M8-01 L2 sealed sandbox runs

All code under `packages/devweft/src/sandbox/` plus the sealed-scanner
header comment; OpenSpec under
`openspec/changes/m8-01-sandbox-l2-sealed/`. Node built-ins only;
erasable TypeScript; relative imports with `.ts`; other modules only
via their `index.ts`. Tests skip with a reason when bwrap/sandbox-exec
is unusable (repository-build rule).

- [x] 1. Write failing tests first (`node:test`, `*.test.ts` next to
  code): injected-probe L2 levels on Linux/macOS/Windows, sealed
  Seatbelt profile text (no `file-write*` to listed paths except
  `/dev/null`, no network allow, no home read grant), Linux real L2
  (loopback blocked, workspace write refused with no file, `$HOME`
  unreadable), darwin-guarded mirrors, real-backend sealed-scanner
  L2 test. Replace the interim "L2 unavailable (later task)" tests.
  Files: `packages/devweft/src/sandbox/sandbox.test.ts`,
  `packages/devweft/src/sandbox/seatbelt.test.ts`,
  `packages/devweft/src/skills/sealed-scanner.test.ts`.
  Proves: RED before implementation (L2 reported unavailable today).
  Result: RED confirmed — exactly the 11 new L2 expectations failed
  (injected levels on all three platforms, sealed profile text);
  all pre-existing tests passed, 16 platform-guarded tests skipped.
  The `$HOME` real tests create a uniquely named disposable fixture
  in the real home (proved to exist outside the sandbox, removed in
  `finally`) and skip only when the host sandbox is unusable. Every
  real L2 test ran here against the host bwrap.
- [x] 2. Implement L2 in `packages/devweft/src/sandbox/index.ts`:
  sealed bubblewrap argv (`--unshare-net` always, all listed paths
  read-only), sealed Seatbelt profile via `seatbeltProfile(spec,
  sealed)`, `levels()` L2 following the L1 trial per platform,
  honest `L2 (sealed)` labels/details; update the stale header comment
  in `packages/devweft/src/skills/sealed-scanner.ts`.
  Proves: task 1 tests GREEN; L1 profile output and L0/L1 behaviour
  unchanged (existing tests green).
  Result: GREEN — sandbox + sealed-scanner suites 53 pass / 0 fail /
  13 skipped (platform guards). `seatbeltProfile(spec)` remains the
  L1 profile byte-for-byte (existing text tests unchanged and green);
  Windows L2 unavailable with the native-Windows L0-only reason.
  No call-site change was needed in `sealed-scanner.ts` beyond its
  header comment (it already requested `L2` with network off).
- [x] 3. Gates: `npx tsc --noEmit -p .` 0 errors; `npm run check`
  green (also with `CI=true`); `npm run lint` clean;
  `openspec validate m8-01-sandbox-l2-sealed --strict` green. Tick
  tasks with results.
  Result: `tsc` exit 0; `npm run lint` clean; `npm run check` 1505
  pass / 0 fail / 18 skipped, identical with `CI=true`
  (boundary check ok); openspec strict "is valid".
- [x] 4. Review follow-up (self-contained HOME fixtures): the L2
  `$HOME` tests create a uniquely named disposable fixture in the
  real home, prove it exists outside the sandbox, and remove it in
  `finally`; they skip only when the host sandbox is unusable.
  Proves: Linux HOME tests execute here (full suite 1506 pass /
  0 fail); the macOS mirrors execute on macos-latest CI.
- [x] 5. Review follow-up (home-covering mounts): at L2 a listed mount
  that is the host home or an ancestor is excluded after resolution
  (`excludeHomeCoveringMounts`, shared by the bwrap argv and the
  Seatbelt profile); scoped descendants stay usable; L1 unchanged.
  Proves: helper unit tests (home, ancestors, `/`, siblings,
  symlinks), sealed-profile text tests, real Linux home-covering and
  scoped-descendant positive tests, darwin-guarded mirrors.
  Result: focused suites 61 pass / 0 fail / 14 skipped; full suite
  1513 pass / 0 fail / 19 skipped (identical with `CI=true`); `tsc`
  0 errors; lint clean; openspec strict valid.
- [x] 6. Review follow-up (relative L2 mounts): listed paths are
  normalised to absolute against the launch cwd (`spec.cwd`) before
  the home check and policy construction, so a relative spelling has
  one interpretation; different-cwd policy tests cover it (helper,
  sealed profile text, real Linux, darwin mirror). L1 unchanged.
  Result: focused suites 65 pass / 0 fail / 15 skipped; `tsc` 0
  errors; lint clean; openspec strict valid. Full `npm run check`
  not re-run for this targeted follow-up per instructions.
- [x] 7. Lead architect reviews, archives and updates status.
