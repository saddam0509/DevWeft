# Proposal: M8-02 Windows owner-only ACL for data roots

## Why

The living `platform` spec (DW-002; ADR-032) requires the four root folders
to be user-only on every OS — 0700 on POSIX, an owner-only ACL on Windows —
but M1-03a deferred the Windows mechanism (design D3: Node has no ACL API
and no dependency is approved) and `ensureRoots` creates Windows roots with
OS-default inherited ACLs. Two `doctor` warnings still carry that deferral:
the overlay line reports "owner-only ACLs are deferred to M6" and the
gateway-token line reports "owner-only checks are skipped on Windows".
ADR-032's owner-only guarantee is therefore unmet on Windows (#74).

## What Changes

- New `packages/devweft/src/platform/acl.ts`: an injectable command runner
  (default `spawnSync`, no shell, argument arrays only) drives the absolute
  System32 `icacls.exe` (never PATH) to remove inheritance and grant only
  the current user full control (`/inheritance:r /grant:r <DOMAIN\user>:(OI)(CI)F`)
  per root; the current user comes from `whoami` at its absolute System32
  path, falling back to `USERDOMAIN`/`USERNAME`. Failures (non-zero exit,
  spawn error, missing binary) are returned as structured results and
  reported by callers — never silent, never swallowed.
- `ensureRoots` (roots.ts) applies that ACL after creating each root on
  win32, via an injected options object so the exact argv is unit-testable
  on Linux. POSIX behaviour is unchanged.
- A read-back check (`checkOwnerOnlyDir` in the platform module) runs
  `icacls <dir>`, parses the ACE list, and confirms only the current user
  (plus SYSTEM/Administrators, which icacls cannot always remove,
  documented) has access; deny entries are ignored, inherited entries are
  a problem, and any other principal is reported precisely.
- `packages/devweft/src/models/overlay.ts`: on Windows the shared
  `checkOwnerOnlyFile` now verifies both the target file's effective ACL
  and its containing root's ACL (injectable seam): a regular file under
  an owner-only directory passes; otherwise the check fails with a precise
  reason so both the overlay loader and the gateway token reader refuse —
  no longer skipped. An independently permissive explicit ACE on the
  child therefore fails even under an owner-only root.
- `packages/devweft/src/cli/doctor.ts`: drop both deferral warnings. The
  overlay line and gateway-token line now report the real ACL verdict:
  ok when the file and containing root are owner-only, warn naming the
  precise problem otherwise.
- Tests: unit tests with an injected runner on any host (exact icacls
  argv, failure reporting, ACL-parse pass/warn), injected Linux-side
  doctor/overlay/gateway cases, and win32-guarded real tests (skip
  "Windows only" elsewhere) proving a fresh root's ACL and a passing
  doctor owner-only check on `windows-latest` CI (architect-proved;
  `.github/workflows` untouched).

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `platform`: the "Folders are created user-only" requirement gains
  scenarios for the narrow-then-verify mechanism, reported failures, and
  `doctor`'s real ACL verdict replacing the deferral warnings.

## Impact

- Affected specs: `platform` (delta only; living spec unchanged).
- Affected code: `packages/devweft/src/platform/**` (new `acl.ts`, exports
  via `index.ts`), `packages/devweft/src/cli/doctor.ts`,
  `packages/devweft/src/models/overlay.ts`, tests next to the code.
  Node built-ins only; no new packages; no workflow edits.
- Affected PRD: DW-002 (platform support), DW-023 (credentials secrecy —
  the owner-only token/overlay files ride on the same guarantee).

## Traceability

- PRD: DW-002, DW-023.
- ADRs: ADR-032 (user-only folders, per-OS roots), ADR-023 (doctor reporting;
  Tier 2 honesty), ADR-018 (owner-only token file), ADR-021 §4 (gateway
  token fallback), ADR-028 (no unreviewed dependency — icacls is a platform
  tool, not a package), ADR-039 (development operations).
- GitHub issue: #74 (M8-02).
- EXECUTION.md scenarios affected: none directly (platform folder creation
  is a mechanism under every scenario's setup).

## Out of scope

- ACL tightening/repair of guarded files: the read-back refuses/warns
  fail-closed, but neither `doctor` nor the loaders rewrite an existing
  child DACL. (`ensureRoots` tightens only the four roots.) POSIX mode
  behaviour (unchanged). CI workflow changes (the architect proves the
  win32-guarded tests on `windows-latest`). Subdirectory tightening inside
  existing roots beyond the four roots themselves.

## Owner approval required

None. No new dependency, no ADR change, no spend, no install, no GitHub
settings. `icacls.exe`/`whoami.exe` are built-in Windows system binaries
invoked at absolute System32 paths.
