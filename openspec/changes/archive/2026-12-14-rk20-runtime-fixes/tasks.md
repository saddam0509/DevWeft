# Tasks: R-N13 — Fix R-K20 runtime findings (F1, F2, F7, F8)

Traceability: PRD DW-007, DW-010, DW-023, DW-024; ADR-021, ADR-022,
ADR-040, ADR-041 decision 3; GitHub issue: none yet; EXECUTION.md
scenarios 2, 4, 9, 10. Evidence:
`docs/research/evidence/installed-e2e-2026-12-15/README.md` (F1, F2,
F7), `screenshots/07-agents-1440-dark.png` (F8). Skills: openspec
workflow, debugging-and-error-recovery, test-driven-development,
graphify (see WORKER-PROCEDURE report).

## 1. F2 first (cheapest, independent)

- [x] 1.1 Red: failing test in `packages/devweft/src/cli/candidates.test.ts`
      — reviewed file value wins over stored overlay row in
      `evidenceFor` (per-field), and/or `serve` start rebuild via
      `replaceOverlayRows` makes a file `trainsOnPrompts: false` take
      effect. Proves: F2 precedence.
- [x] 1.2 Green: in `packages/devweft/src/cli/candidates.ts` make
      `evidenceFor()` prefer the reviewed-file entry per field; in
      `packages/devweft/src/cli/serve.ts` rebuild stored overlay rows
      from the reviewed file on start and on reload using the existing
      catalogue helper (`replaceOverlayFromFile`); update the old
      "Stored evidence wins" test to the new ADR-041 rule.
- [x] 1.3 Red→green: `devweft overlay add --trains-on-prompts
      <yes|no|unknown>` in `packages/devweft/src/cli/overlay.ts`
      writes `trainsOnPrompts` true/false/absent into the reviewed
      entry via the existing confirmed write path; `unknown` keeps
      `training-consent-missing`. Test in `cli/overlay.test.ts`.

## 2. F8 — leadership renewal in place

- [x] 2.1 Red: fake-clock test in `packages/devweft/src/leadership/leadership.test.ts`
      — live holder renewed at the interval over 10 TTLs keeps the same
      epoch and writes no history row; today it transfers each TTL.
- [x] 2.2 Green: in `packages/devweft/src/leadership/leadership.ts`
      `reconcileLeadership()` renews a live eligible holder in place
      (`renewLeadershipLease`, same token) before any transfer;
      expired leases still transfer with `lease-expired`.
      Verify `controller.tick()` cadence vs `leaseTtlMs` (serve timer).

## 3. F1/F7 — L1 binds after the `/tmp` mask

- [x] 3.1 Red: argv test in `packages/devweft/src/sandbox/sandbox.test.ts`
      (and/or `execution/l1-paths.test.ts`) — MCP binary under `/tmp`
      appears as a single-file read-only bind after `--tmpfs /tmp`,
      never its parent directory. Today absent.
- [x] 3.2 Green (F1): in `packages/devweft/src/execution/index.ts`
      resolve the MCP binary path from the generated agent config and
      add it to `readOnlyFileBinds` (exact file, read-only);
      in `packages/devweft/src/sandbox/index.ts` ensure file binds
      apply after the tmpfs mask. Fail closed if unresolvable.
- [x] 3.3 Red: argv test — declared toolchain folder's
      `lib/node_modules/npm` binds read-only alongside `bin` when
      present. Today absent.
- [x] 3.4 Green (F7): in `packages/devweft/src/execution/index.ts`
      (toolchain bind computation) add the npm prefix bind when the
      subfolder exists; keep binds read-only, home hidden.
- [x] 3.5 Bwrap-gated integration test (skip when bwrap absent):
      real L1 run of `npm --version` and `npm test` in a fixture
      toolchain dir succeeds. File: `execution/l1-paths.test.ts`.

## 4. Verification

- [x] 4.1 `npm run typecheck` from repo root.
- [x] 4.2 `npm run check` (boundary check + full test suite).
- [x] 4.3 `openspec validate rk20-runtime-fixes --strict`.
- [x] 4.4 Real check on this Linux host: fresh `npm run sea` build
      under `/tmp/<scratch>/bin`, scratch `DEVWEFT_HOME`, disposable
      repo, one task on `omniroute/coding-free-fallback` at L1 whose
      first attempt reaches `awaiting-review` with `npm test` passing
      inside the sandbox. Stop only self-started processes, by PID.
- [ ] 4.5 Update PROJECT-STATUS.md / SESSION-HANDOVER.md only if the
      task allows it (worker: never edit shared status files — record
      in the report instead).

## Progress note

(appended during work; at ~75% context also release f2599d47 and
report to architect 92f67aac)

- OpenSpec change `rk20-runtime-fixes` created (proposal, deltas for
  worker-sandbox/provider-eligibility/architect-leadership, design,
  tasks). Validated `--strict` clean.
- F2 done (red→green): `evidenceFor` prefers reviewed file per field;
  `ServeHandler` constructor rebuilds stored overlay rows from startup
  entries; `reloadOverlay` already rebuilt rows (unchanged);
  `overlay add --trains-on-prompts yes|no|unknown` writes
  trainsOnPrompts true/false/absent. Tests: candidates.test.ts (3 new),
  overlay.test.ts (3 new) green.
- F8 done (red→green): `reconcileLeadership` renews a live eligible holder
  in place (`renewLeadershipLease`, same token, no history row); expired
  leases still transfer `lease-expired`. Tests: 2 new fake-clock tests in
  leadership.test.ts green; expired-same-holder transfer still covered.
- F1 done (red→green, corrected by the real check): initial shape put the
  exact MCP binary on cross-path `readOnlyFileBinds`, whose validation
  refuses identical source/target fail-closed (`sandbox-unavailable`,
  attempt pid null in the first real run) — root cause found via the real
  check. Final shape: `resolveAgentLaunchPaths` returns
  `readOnlyLaunchFiles` (exact MCP binary under `/tmp`, never parent
  dir/home), merged into the ordinary `readOnlyPaths` at L1/L2, applied
  after the tmpfs mask like the command file. Tests: 2 new launch-paths
  tests + argv ordering green; full l1-paths suite green.
- F7 done (red→green): `checkToolchainPaths` also binds the npm install
  prefix read-only when present. Initial shape probed
  `<folder>/lib/node_modules/npm` (version-root shape) — the real check
  exposed the gap: evidence configs declare the `bin/` folder, so the
  prefix was never derived and `bin/npm`'s symlink dangled ("npm symlink
  is broken" in worker logs, `npm: command not found`). Final shape:
  `resolveNpmPrefix(root)` follows `<folder>/npm`'s symlink chain to the
  cli file, then falls back to `<folder>/lib/node_modules/npm` and (for
  `…/bin` folders) `<folder>/../lib/node_modules/npm`. Tests: helper
  (both folder shapes) + argv + real-sandbox `npm --version`/`npm test`
  in l1-paths.test.ts green.
- Verification: `npm run typecheck` clean; `npm run check` 2298 tests,
  2269 pass, 0 fail, 29 skipped (Node-26 SEA gated);
  `openspec validate rk20-runtime-fixes --strict` clean.
- 4.4 real check DONE (three runs, each root-caused; final run clean):
  fresh `npm run sea` build copied to `/tmp/opencode/rk20-fix-check3/bin`
  (sha256sum OK), scratch `DEVWEFT_HOME`, disposable git repo, task `t1`
  on `omniroute/coding-free-fallback` at L1: **attempt 1 reached
  `awaiting-review` in ~30s**; worker logs contain zero
  "command not found"; `npm test` ran inside the sandbox
  (`> demo@1.0.0 test` → `node --test`, pass 2 / fail 0); `multiply`
  export + test committed on `task/t1-t1`; direct bwrap probe with the
  derived binds: `npm --version` → 11.21.3. Earlier runs proved F1's
  first-attempt reachability and surfaced the two shape bugs above
  (cross-path bind refusal; bin-folder prefix gap) — both fixed
  root-cause and re-proven. Self-started servers stopped by PID only
  (722570, 809056, 814372); nothing committed or pushed.
- Review R-N13 fixes applied (architect feedback, 2026-12-14):
  1. `resolveNpmPrefix` step (1) was dead code (`dirname(npm-cli.js)` is
     `.../npm/bin`); it now walks up from the resolved cli file to the
     nearest `lib/node_modules/npm` ancestor. New test proves the symlink
     chain alone resolves the prefix.
  2. Acceptance tightened: only a real path ending
     `<sep>lib<sep>node_modules<sep>npm` is ever bound (no bare `npm`
     final-segment match). New test: `~/x/npm` outside `lib/node_modules`
     is not bound and resolves to `undefined`.
  3. Leadership renewal throttled: `reconcileLeadership` renews only when
     `expiry - ts < ttlMs/2`; earlier ticks are `kept` with no store
     write. Fake-clock tests updated (no renewal at exactly half TTL;
     ~2 renewals per TTL over 10 TTLs, token 1 throughout, no history
     rows). Bound paths on this host unchanged → no SEA rerun needed.
     Verification after the fixes: typecheck clean; `npm run check`
     2300 tests, 2271 pass, 0 fail, 29 skipped; `--strict` valid.
- Remaining: lead architect review/integration (not worker scope).
