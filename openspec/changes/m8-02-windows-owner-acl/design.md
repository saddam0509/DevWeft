# Design: M8-02 Windows owner-only ACL for data roots

## Context

See proposal.md. Authority: `openspec/specs/platform/spec.md` (scenario
"Windows roots get an owner-only ACL"; doctor reports paths/warnings/checks
read-only), ADR-032 ("Folders are created user-only (0700; owner-only ACL
on Windows)"; implemented in the Platform module without a dependency),
ADR-023 (Tier 2 = reduced guarantees, honestly reported), ADR-018
(owner-only token file), ADR-021 §4 (gateway token file fallback warns),
and the archived M1-03a design D3, which deferred this mechanism because
Node has no ACL API and no dependency was approved. The task settles D3:
invoke the built-in `icacls.exe` at its absolute System32 path with argv
arrays (no shell), injected for tests.

Current state: `ensureRoots` (platform/roots.ts) mkdirs the four roots
(0700 POSIX, OS-default ACL win32, silent). `checkOwnerOnlyFile`
(models/overlay.ts) stats uid/mode on POSIX and returns ok on win32
without checking anything; `cli/doctor.ts` turns that into the two
deferral warnings. Callers of `ensureRoots` are `Platform.ensureRoots`
(port) and serve startup; `checkOwnerOnlyFile` feeds `loadReviewedOverlay`
and `readGatewayToken` (cli/serve.ts).

## Goals / Non-Goals

**Goals:** Windows roots created owner-only via icacls (inheritance
removed, current user only); every failure reported (never silent); a
read-back ACL check usable by doctor and by the shared owner-only file
check; both deferral warnings replaced by the real verdict. Every branch
unit-testable on Linux through an injected runner; real-OS behaviour
proved by win32-guarded tests on `windows-latest`.

**Non-Goals:** Per-file ACL setting; POSIX changes; workflow edits;
tightening pre-existing subdirectories; a native ACL dependency.

## Decisions

### Mechanism — acl.ts in the platform module

New `packages/devweft/src/platform/acl.ts`, exported only through
`platform/index.ts` (port exports added to the `Platform` namespace:
`applyOwnerOnlyAcl`, `checkOwnerOnlyDir`, plus the `CommandRunner`,
`AclApplyResult`, `AclCheckResult`, `OwnerOnlyDirCheck` types). Node
built-ins only (`node:child_process` spawnSync, `node:path` win32 joins).

- **Runner injection.** `CommandRunner = (file, args) => { status, stdout,
  stderr }` — argv arrays only, never a shell string (a path with spaces
  or quotes cannot inject arguments). Default runner: `spawnSync(file,
  args, { encoding: 'utf8', shell: false, windowsHide: true, timeout })`;
  spawn errors and signals map to status -1 with the error message in
  stderr. Injectable through `ensureRoots(roots, platform, options)` and
  directly on the exported functions, so tests assert the exact argv on
  Linux (same pattern as the sandbox/git injectable runners).
- **Absolute binaries, never PATH.** `system32Path(name, env)` resolves
  `%SystemRoot%\System32\<name>` with win32 joins; `SystemRoot` comes from
  the injected env (default `process.env`), falling back to `C:\Windows`
  when unset/relative. `icacls.exe` and `whoami.exe` are the only tools.
- **Current user.** `currentWindowsUser(runner, env)`: `whoami` at the
  System32 path, trimmed first line, must look like `DOMAIN\user` (or
  `user`); on any failure fall back to `USERDOMAIN\USERNAME` (or bare
  `USERNAME`) from env. Undeterminable → the apply fails with a reported
  error, never a guessed grant.
- **Apply** (`applyOwnerOnlyAcl(dir, opts)`): runs
  `icacls.exe <dir> /inheritance:r /grant:r <user>:(OI)(CI)F` as an argv
  array. `/inheritance:r` removes inherited ACEs (the inherited
  Users/Authenticated Users grants a fresh `%LOCALAPPDATA%` folder
  carries); `/grant:r` replaces any existing entry for the user and
  grants full control recursively (`(OI)(CI)F`) so children created later
  under the root inherit owner-only. Non-zero exit → `{ ok: false,
  detail }` naming dir, user and icacls stderr/exit; the caller reports.
  A zero exit is not yet success: the root is read back immediately, and
  any surviving unrelated explicit ACE (which `/inheritance:r /grant:r`
  does not remove from a pre-existing root) makes the result a precise
  reported failure. The unrelated entry is not rewritten.
- **ensureRoots failure reporting.** `ensureRoots` gains an options
  object (third parameter; existing two-arg callers unchanged):
  `{ runner?, env?, onAclFailure? }`. On win32, after each recursive
  mkdir, the ACL is applied; a failure invokes `onAclFailure` with the
  precise problem (default: `console.error` — reported, never silent)
  and roots creation continues (a failed ACL must not crash startup
  before anything can be diagnosed; doctor will warn). POSIX unchanged.

### Read-back check — checkOwnerOnlyDir

`checkOwnerOnlyDir(dir, opts)` runs `icacls.exe <dir>` (no recursion —
the root's own DACL is what gates the files inside) and parses ACE lines
`PRINCIPAL:(FLAGS)PERMS` / `PRINCIPAL:PERMS`, allowing an optional
`\\\\?\\` prefix and quoted paths. Verdict:

- **ok** — current user has an allow ACE, and the only other allow
  principals are `NT AUTHORITY\\SYSTEM` / `BUILTIN\\Administrators`
  (icacls `/inheritance:r` + `/grant:r` does not remove pre-existing
  SYSTEM/Administrators entries on every build; design decision:
  tolerate them, documented here and in code, because they are the
  machine's own administration principals, never other users).
- **fail (problems listed precisely)** — any other principal with an
  allow (e.g. `BUILTIN\\Users`, `NT AUTHORITY\\Authenticated Users`,
  `Everyone`, another user), any inherited ACE (`(I)` in the flags, i.e.
  inheritance was not removed), or the current user missing. Deny ACEs
  are ignored for the verdict (they only restrict; a deny can never
  grant another principal access). Unparseable/empty output, runner
  failure, or undeterminable user → fail with that precise detail.
  Comparison is case-insensitive (Windows principal names are).

### Shared file check on Windows — overlay.ts

`checkOwnerOnlyFile(path, statOverride?, opts?)` keeps its exact POSIX
behaviour. On win32 it verifies, in order, the target is a regular file,
its own effective ACL contains no non-tolerated extra principal, and its
containing root's ACL has inheritance removed and is owner-only:

- non-regular target → `owner-only-file-not-regular`;
- file ACL failure → `owner-only-file-not-owner-only` (this catches an
  independently permissive explicit child ACE under an owner-only root);
- containing-directory failure → `owner-only-dir-not-owner-only`.

`loadReviewedOverlay` maps those reasons to `overlay-file-not-regular`,
`overlay-file-not-owner-only` and `overlay-dir-not-owner-only`; the
gateway reader's `readGatewayToken` surfaces the reason as its refusal
string (unchanged shape). The injectable `aclCheck` seam is a per-path
check used for both targets in tests, while production defaults use the
platform file and directory checks. ENOENT stat still yields `absent`
before any ACL work. This makes the win32 behaviour fail-closed for both
guarded files, exactly as a loose mode is refused on POSIX. A moved file
keeps its DACL, so checking only the parent would be insufficient; the
file read-back closes that gap.

### Doctor — cli/doctor.ts

- `overlayDoctorInfo`: on win32, when the overlay loads, run the real
  dir check on the config root: ok → `ok` with the loaded-entries detail;
  fail → `warn` (detail names the precise problems, entries still
  listed). The "deferred to M6" string is deleted. (Refused overlays
  still `fail` via the loader's own reasons, unchanged.)
- `gatewayTokenDoctorInfo`: on win32, the token check verdict now comes
  from the containing-root ACL: ok → `ok` "gateway token present
  (owner-only directory)" plus the existing file-fallback warning;
  fail → `warn` naming the precise problem. The "checks are skipped on
  Windows (file is unprotected there)" string is deleted.
- Both helpers gain an injectable seam parameter (dir-check) defaulting
  to the platform check, so tests assert pass/warn on Linux; the real
  win32 test asserts the fresh-root pass through `runDoctor`'s helpers.
  Doctor stays read-only: icacls reads only, no `/grant`, no mkdir.

### Platform differences

| Platform | Folder creation | File guard (overlay/token) |
|---|---|---|
| Linux/macOS | mkdir 0700 (unchanged) | uid/mode stat (unchanged) |
| Windows | mkdir, then icacls `/inheritance:r /grant:r` current user `(OI)(CI)F`; failures reported via callback/console | regular-file stat plus file ACL and containing-dir ACL read-back; either non-owner-only refuses the file |

### Test strategy

TDD, tests first, `node:test` next to the code:

- `platform/acl.test.ts`: injected runner asserts exact argv for apply
  (absolute SystemRoot binary, dir first, `/inheritance:r`, `/grant:r
  <user>:(OI)(CI)F`), whoami argv + env fallback user, non-zero runner →
  reported failure (no throw), unparseable whoami → env fallback,
  SystemRoot fallback `C:\Windows`. ACL-parse: owner-only output passes;
  extra principal (`BUILTIN\\Users`) fails naming it; inherited `(I)`
  ACE fails; SYSTEM-only extra passes (documented tolerance); deny ACE
  ignored; runner failure fails with detail; user missing fails.
- `platform/roots.test.ts` additions: injected win32 ensureRoots calls
  the runner once per root with the exact apply argv and leaves the
  folders created; a failing runner reports through `onAclFailure` per
  root and does not throw; POSIX path never invokes the runner.
- `models/overlay.test.ts` additions: injected win32 file/dir checks ok
  loads a valid file; permissive child refuses with
  `overlay-file-not-owner-only`; failing dir-check refuses with
  `overlay-dir-not-owner-only`; neither reads content first; ENOENT still
  absent. (Platform seams injected; no real icacls on Linux.)
- `cli/doctor` coverage in existing suites (`serve-gateway.test.ts`):
  gateway token + injected ok dir-check → ok with fallback warning;
  failing dir-check → warn naming the problem; overlay-equivalent via
  `overlayDoctorInfo` direct tests in a new `cli/doctor.test.ts` with
  injected seam (loaded overlay + ok → ok; failing → warn precise).
- Real-OS (win32-guarded, `{ skip: process.platform !== 'win32' ? 'Windows
  only' : false }`): fresh temp roots via `Platform.ensureRoots` →
  `Platform.checkOwnerOnlyDir` ok for each root; inheritance removed
  (read-back has no `(I)` ACE); the guarded-file check passes for a token
  under such a root; granting `Everyone` read to the token alone still
  leaves the root check ok but makes the guarded-file check fail;
  `gatewayTokenDoctorInfo` passes on that token before the extra grant.
  Skipped everywhere else; target Windows CI is still required to prove
  these real-OS assertions (workflows untouched).

### Risks / Trade-offs

- **icacls cannot run** (binary missing, policy lock-down): apply returns
  a reported failure; `ensureRoots` reports it per root and continues;
  doctor/checks warn precisely. Never a silent grant.
- **SYSTEM/Administrators ACEs survive** `/inheritance:r` on some
  builds: tolerated and documented (machine administration principals,
  not other users); every other extra principal fails the check.
- **`whoami` locale**: output is a `DOMAIN\\user` token, locale-free; the
  env fallback covers a failed/absent whoami.
- **ensureRoots on existing roots**: re-applying the ACL is idempotent
  and `/grant:r` keeps the user's entry exact; contents untouched
  (icacls on the root only changes the root's DACL — children inherit the
  new `(OI)(CI)` entry, which is the desired owner-only inheritance).
  Unrelated explicit ACEs on a pre-existing root survive
  `/inheritance:r /grant:r`; the read-back verification reports them
  precisely instead of silently rewriting user ACL entries.
- **Existing child DACLs are not repaired**: a moved/pre-existing file may
  carry explicit ACEs. The guard now fails closed on them, but it does not
  rewrite the child ACL; `doctor` reports the precise problem.
- **Doctor read-only**: the check never writes ACLs; tightening happens
  only in `ensureRoots` (serve startup), matching the existing
  "doctor does not modify settings" scenario.

## Architect review (2026-12-10)

Reviewed the diff (with the epoch-2 backup review). `icacls.exe` and `whoami.exe` run at their absolute `%SystemRoot%\System32` paths with argument arrays, no shell; the current user is never guessed (no grant when undeterminable); every failure is reported, and doctor reads the ACL back and reports the precise problem. POSIX mode-bit tests skip on Windows. Proven on CI: `sandbox-os (windows-latest)` ran the new ACL step green (PR #78, 2ff8074). Merged docs/foundation. Reran: lint clean; `tsc` 0 errors; `npm run check` (CI=true) green; `openspec validate --strict` valid.
