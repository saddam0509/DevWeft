# Tasks: R-M02 private per-attempt agent data dir (GitHub #113)

## 1. Specification

- [x] 1.1 Create change `sandbox-private-agent-data`: `proposal.md`, `design.md` (honoured-variable evidence recorded), delta spec for `worker-sandbox` (ADDED private-data-dir + M10-06-preservation requirements); verify with `openspec validate sandbox-private-agent-data --strict` zero warnings

## 2. Execution adapter — private dir helper (failing-first)

- [x] 2.1 Failing-first: `packages/devweft/src/execution/l1-paths.test.ts` additions — pure helper tests: creates `<base>/opencode` 0700 owned, seeds a host `auth.json` byte-copy (0600) when present and nothing when absent, refuses symlink/foreign-owned/create-failure fail-closed, removal succeeds and a failed removal retains the dir
- [x] 2.2 Implement the private-dir helper in `packages/devweft/src/execution/index.ts` (create/seed/remove, injectable temp parent), keyed on definitions declaring a writable `data` home folder

## 3. Launch wiring (failing-first)

- [x] 3.1 Failing-first: launch-spec tests with the capturing fake sandbox — L1 spec has no writable bind covering the host data folder or its snapshot config path (host snapshot path asserted outside every writable bind), `XDG_DATA_HOME` points at the private base, private folder in ordinary `writablePaths`, host auth file in `readOnlyFileBinds`; L2 keeps the private folder read-only via ordinary mounts; L0 and definitions without a writable data folder are unchanged; fake-CLI integration agent sees the redirect and the seeded auth
- [x] 3.2 Implement the `start()` wiring in `packages/devweft/src/execution/index.ts`: filter the host data folder out of `agentWritablePaths`, set the env redirect, add private folder + auth bind, remove the private dir in the exit path

## 4. Real-sandbox proof (failing-first)

- [x] 4.1 Failing-first: real-bwrap Linux test — writing `<host data>/snapshot/x/config` inside fails (EROFS/ENOENT) with the host config byte-identical, the private dir stays writable, the host `auth.json` is readable via the read-only bind and an overwrite of it fails; existing M10-06 tests (pure + real-bwrap + guard) still pass
- [x] 4.2 Confirm the Seatbelt profile text carries the auth deny-write after the private write allowance and the M10-06 protected shields unchanged (`seatbeltProfile` unit coverage in `packages/devweft/src/execution/l1-paths.test.ts`); confirm `readOnlyFileBinds` fail-closed validation (missing/symlink source or target refuses the launch)

## 5. Gates

- [x] 5.1 `npm run typecheck` zero errors; `npx oxlint --deny-warnings <changed files>` clean; `node scripts/check-boundaries.ts` clean
- [x] 5.2 `cd packages/devweft && node --test --test-reporter=tap src/sandbox/*.test.ts src/execution/*.test.ts` — all pass except the known pre-existing "L1 sandbox dies with its parent" failure (reported, not fixed here); `npm run check` green apart from that known failure
- [x] 5.3 `openspec validate sandbox-private-agent-data --strict` zero warnings; tick every task above except 5.4
- [x] 5.4 Lead architect reviews, archives and updates status
