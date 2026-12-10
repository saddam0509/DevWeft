# Tasks: M8-02 Windows owner-only ACL for data roots

All code under `packages/devweft/src/platform/`, `packages/devweft/src/cli/doctor.ts`,
`packages/devweft/src/models/overlay.ts`, tests next to the code, and this change
folder. Node built-ins only; erasable TypeScript; relative imports with `.ts`;
other modules only via their `index.ts`. Files allowed:
`packages/devweft/src/platform/**`, `packages/devweft/src/cli/doctor.ts`,
`packages/devweft/src/models/overlay.ts`, tests, this change folder. Never commit,
push, run `graphify update`, or edit ADRs/status/handover/living specs.

- [x] 1. Write failing tests first (`node:test`, `*.test.ts` next to code):
  `platform/acl.test.ts` injected-runner exact icacls/whoami argv (absolute
  SystemRoot binary, `/inheritance:r`, `/grant:r <user>:(OI)(CI)F`), failure
  reporting (non-zero exit, spawn failure, undeterminable user), env fallback
  user, and ACL-parse verdicts (owner-only pass, extra principal named,
  inherited ACE fail, SYSTEM tolerated, deny ignored, runner failure);
  `platform/roots.test.ts` win32-injected ensureRoots (runner per root,
  failure reported via callback, POSIX never runs it); `models/overlay.test.ts`
  win32 injected dir-check (ok loads, fail refuses before read);
  `cli/doctor.test.ts` + serve-gateway additions (injected ok → pass,
  injected fail → warn naming the problem, no deferral/J-silence strings).
  Files: `packages/devweft/src/platform/acl.test.ts`,
  `packages/devweft/src/platform/roots.test.ts`,
  `packages/devweft/src/models/overlay.test.ts`,
  `packages/devweft/src/cli/doctor.test.ts`.
  Proves: targeted suites fail RED before implementation (new exports missing).
- [x] 2. Implement `packages/devweft/src/platform/acl.ts` (injectable
  CommandRunner, absolute System32 icacls/whoami, env SystemRoot fallback,
  current-user resolution) with `applyOwnerOnlyAcl` and `checkOwnerOnlyDir`;
  export via `platform/index.ts` (Platform namespace + types). Wire
  `ensureRoots` win32 ACL application with reported failures
  (`onAclFailure`, default console.error), POSIX unchanged.
  Proves: task 1 platform tests pass GREEN on Linux.
- [x] 3. Wire the real check: `models/overlay.ts` win32 containing-dir ACL in
  `checkOwnerOnlyFile` (injectable seam; refusal `overlay-dir-not-owner-only`);
  `cli/doctor.ts` overlay + gateway-token lines report the ACL verdict
  (pass when owner-only, warn naming the precise problem otherwise) and both
  "deferred/skipped on Windows" strings are removed.
  Proves: task 1 overlay/doctor tests pass; POSIX behaviour unchanged.
- [x] 4. win32-guarded real tests (skip "Windows only" elsewhere): a fresh
  `Platform.ensureRoots` root has inheritance removed and the current user
  granted (`checkOwnerOnlyDir` ok, no `(I)` ACE); doctor passes the
  owner-only check for a token under such a root.
  Proves: suites pass on Linux with the guards skipped; the architect proves
  them on `windows-latest` CI (`.github/workflows` untouched).
- [x] 5. Gates: `npx tsc --noEmit -p .` 0 errors; `npm run check` green (also
  with `CI=true`); `npm run lint` clean; `openspec validate
  m8-02-windows-owner-acl --strict` green. Tick tasks with results.
- [x] Lead architect reviews, archives and updates status.

## Scenario coverage (living `platform` spec)

| Scenario | Coverage |
|---|---|
| Windows roots get an owner-only ACL | Injected argv tests + win32-guarded real read-back test. |
| Windows ACL application is narrow and verified | Exact-argv unit tests; read-back verdict tests. |
| Windows ACL failure is reported, never silent | Injected failure tests (apply + ensureRoots callback). |
| Doctor reports the real Windows ACL verdict | Injected-seam doctor tests (pass/warn precise); win32-guarded real pass. |
| Roots 0700 / cache deletable / content untouched | Existing roots tests (unchanged, still green). |
| Doctor prints paths / checks / warnings / refusal / read-only | Existing doctor tests (unchanged). |

## Results

- Task 1: RED confirmed — targeted suites 18 fail (new exports/behaviour
  missing) before implementation; GREEN after: acl/roots/overlay/doctor/
  serve-gateway suites 82 tests, 80 pass, 2 skipped (win32-guarded).
- Task 2–3: implemented as designed; both deferral strings removed from
  doctor.ts (remaining "deferred to M6" in the tree is execution
  named-pipe parity, out of scope).
- Task 4: real-OS tests are win32-guarded and skip "Windows only" here;
  the architect proves them on `windows-latest` CI.
- Task 5: `npx tsc --noEmit -p .` exit 0; `npm run lint` exit 0;
  `openspec validate m8-02-windows-owner-acl --strict` "is valid";
  `openspec validate --all --strict` clean (36 passed) at the initial
  implementation. After the security follow-up below, full `npm run check`
  is 1541 tests, 1525 pass, 0 fail, 16 skipped — identical with `CI=true`.
- Security follow-up (2026-12-10): the shared Windows file guard now also
  verifies the actual regular file's effective ACL before consuming data.
  A protected directory with an independently permissive child is refused
  before reading (`overlay-file-not-owner-only` / gateway
  `owner-only-file-not-owner-only`), and the win32-guarded real test
  grants `Everyone` read to the token alone to prove the root stays ok
  while `checkOwnerOnlyFile` fails. Focused suites after the follow-up:
  69 tests, 67 pass, 0 fail, 2 skipped (win32-guarded); target Windows
  CI is still needed to prove the real-OS assertions.
- Apply verification follow-up (2026-12-10): `applyOwnerOnlyAcl` reads
  each root back before reporting success. A successful
  `/inheritance:r /grant:r` that leaves an unrelated explicit ACE on a
  pre-existing root is reported through `onAclFailure` naming that
  principal; the entry is not rewritten. Mocked tests assert apply →
  read-back ordering per root and the surviving-ACE refusal. Focused
  suites after this follow-up: 92 tests, 90 pass, 0 fail, 2 skipped
  (win32-guarded). The `sandbox-os` Windows CI step added for M8-02 runs
  the platform ACL/roots and doctor files, so the real-Windows assertions
  are covered there once the architect's GitHub operations run it.
