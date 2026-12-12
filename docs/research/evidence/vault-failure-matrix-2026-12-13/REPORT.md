# IMPL-VAULT-FAIL — locked-vault & bad-credential failure matrix evidence

**Task:** IMPL-VAULT-FAIL (id `7d06e8ae`) — capability gap from the product
capability audit, MATRIX row 6 ("Providers, keys and onboarding") /
`key-vault` spec row: *"Locked-vault/bad-cred flows unexercised."*
**Date:** 2026-12-13 · **Baseline:** `origin/docs/foundation` @ `3313248`
**Scope:** research evidence only (exempt from OpenSpec per ADR-036) plus
automated-test extensions where a coverage gap was demonstrable. No product
behaviour was changed; no commit/push by this worker.

## Verdict

**The locked-vault and bad-credential failure matrix holds end-to-end.**
Every refusal path exercised — at the `SecretStore` port, the vault
service, the HTTP API and the real `serve` + CLI — refuses cleanly,
changes nothing, and never echoes the secret. Seven new automated tests
pin the previously-uncovered cells; a live run-matrix script exercises the
real server process five times from disposable homes. **18/18 live checks
PASS; 73 vault-related tests pass (12 skipped, 0 fail).**

The one nuance found (not a defect): exporting an *empty* locked vault
succeeds (HTTP 200) because it reads no secret — the bundle is empty but
valid. The refusal bites the moment a secret must be read or written. This
is now pinned by tests so it cannot silently regress either way.

## Safety boundary (honoured throughout)

- All live runs used fresh `DEVWEFT_HOME` dirs under
  `/tmp/opencode/vault-fail-matrix-<pid>/`, removed on success.
- The runner strips inherited `DEVWEFT_HOME`/`XDG_*` from its env before
  spawning (no ambient root can leak in).
- Secrets are fake (`sk-fakeMatrixSecret...a9F2`); no real credential was
  read, written or probed.
- Owner roots verified untouched after the runs:
  `~/.config/devweft/api-token` (mtime 2026-12-10) and
  `~/.local/share/devweft/livedata.json` (mtime 2026-12-11) predate this
  session. `secret-tool` is **not installed** on this host, so no OS
  keychain was touched at all.

## Skills applied

- **graphify** — invoked before reading any vault source:
  `graphify query "vault keychain locked passphrase"` (BFS, 235 nodes;
  re-run with `--budget 7400` for the full edge list). Key nodes used:
  `VAULT_PASSPHRASE_ENV` (`vault/detect.ts:26`), `detectVaultBackend()`
  (`detect.ts:34`), `.locked()` (`vault/types.ts:44`),
  `createEncryptedFileStore()` / `createSecretServiceStore()` /
  `createUnavailableStore()` (`vault/backends.ts:257/78/294`),
  `decryptWithPassphrase()` (`vault/crypto.ts:45`),
  `createVaultService()` (`vault/service.ts:107`). Every graph finding was
  then verified against the cited source line before use (ADR-037).

## What already existed (baseline, `3313248`)

| Cell | Existing coverage |
|---|---|
| Wrong passphrase `get` refused (encrypted-file) | `vault.test.ts` "encrypted-file fallback" |
| Locked `put` refused, nothing written | same test |
| `unavailable` store refuses all ops | same file |
| Linux fallback / unavailable detection | same file |
| Import wrong passphrase refused (service + HTTP) | `service.test.ts`, `vault-routes.test.ts` |
| Secret-service outage at probe time | `secretServiceReachable` unit test |
| Real-OS round trips | `vault-real-os.test.ts` (skips off-platform) |

## Gaps found and closed (this task)

| # | Gap | New test (all PASS) |
|---|---|---|
| 1 | Locked `get` never asserted (only `put`) | `vault.test.ts` — locked + empty-string passphrase refuse `get`/`put`, correct passphrase still reads after |
| 2 | Corrupt `.enc` entry (bit-flip) → GCM auth failure path untested | `vault.test.ts` — secret-free `VaultError`, not a raw crypto crash |
| 3 | Secret-service outage *after* detection (store/lookup/clear fail, spawn ENOENT) | `vault.test.ts` — all three ops refuse `unavailable` |
| 4 | `DEVWEFT_VAULT_PASSPHRASE=""` detection path | `vault.test.ts` — stays `unavailable` + locked |
| 5 | Locked backend through the **service** (real `createEncryptedFileStore(undefined)` + real store) | `service.test.ts` — `addKey` refuses `unavailable`, zero metadata rows; empty-vault export contract pinned |
| 6 | Restart under wrong passphrase (existing key) through the service | `service.test.ts` — metadata lists, `verify`/`vaultSecrets` refuse, fingerprint intact, correct passphrase still reads |
| 7 | Locked vault over HTTP (`503 unavailable` envelope) | `vault-routes.test.ts` — status reports `encrypted-file/locked:true`, add → 503, no secret echoed, store unchanged |

## Live evidence — `run-matrix.mjs` (real `serve` + CLI)

Script: [`run-matrix.mjs`](run-matrix.mjs) — five real `serve` lifecycles
from disposable `/tmp/opencode` homes (Linux encrypted-file fallback forced
via a bogus `DBUS_SESSION_BUS_ADDRESS`; this host has no `secret-tool`, so
detection deterministically takes the fallback/unavailable branch — exactly
the Linux path the task asks to exercise).

```
PASS [A] status backend=unavailable locked=true (expected unavailable/true)
PASS [A] add refused status=503 secret-echoed=false (expected 503/false)
PASS [A] list after refusal keys=0 (expected 0)
PASS [A] cli key list exit=0 out="(no vault keys)"
PASS [C] status backend=encrypted-file locked=false
PASS [C] detail warns fallback: "encrypted-file fallback: … (weaker than the OS keychain; …)"
PASS [C] add status=201 id=set secret-echoed=false
PASS [C] fallback file mode=600
PASS [C] list fingerprint=…a9F2 secret-echoed=false
PASS [C] export status=200 bundle-bytes=488 secret-echoed=false
PASS [C] cli key add exit=0 out="key-9y7zVujKTxeC  anthropic  cli-key  …a9F2  account: -"
PASS [B] status backend=encrypted-file locked=false (passphrase present, so not "locked")
PASS [B] metadata still listable keys=2 (metadata holds no secret)
PASS [B] verify refused status=503 secret-echoed=false
PASS [B] import wrong passphrase status=400 secret-echoed=false
PASS [D] status backend=unavailable locked=true (expected unavailable/true)
PASS [D] add refused status=503
PASS [E] cli key list (no controller) exit=4 (expected 4)
MATRIX RESULT: PASS (18/18; throwaway homes removed)
```

Case map: **A** locked/no-passphrase refuse · **C** Linux encrypted-file
fallback happy path (incl. CLI stdin-secret add, owner-only `0600` file,
warned detail) · **B** wrong-passphrase restart refuses secret reads while
metadata stays listable · **D** empty passphrase never downgrades ·
**E** no-controller CLI exit 4 (spec scenario "Controller down").

Runner pitfalls found & fixed during the exercise (kept in the script as
guardrails): `livedata.json` is `{port,pid}` only — the bearer token lives
in `<home>/config/api-token`; API calls need an explicit loopback `Host`
header (admission); `DEVWEFT_HOME` maps config→`<home>/config`,
data→`<home>/data` (`platform/roots.ts`).

## Automated evidence

```
node --test packages/devweft/src/vault/vault.test.ts \
           packages/devweft/src/vault/service.test.ts \
           packages/devweft/src/vault/vault-real-os.test.ts \
           packages/devweft/src/vault/leak-guard.test.ts \
           packages/devweft/src/api/vault-routes.test.ts \
           packages/devweft/src/cli/keys.test.ts \
           packages/web/test/vault-view.test.ts packages/web/test/vault.test.ts
→ tests 85 · pass 73 · fail 0 · skipped 12
```

Skips are the expected platform gates (real macOS Keychain / Windows DPAPI
proofs run only in the CI `sandbox-os` job; real `secret-tool` absent on
this host). `npm run typecheck` / `npm run lint` are no-ops in this
worktree (`typescript`/`oxlint` not installed in the linked tree — reported
as skipped, not passes).

New tests added (7):
- `vault/vault.test.ts` (+4): locked get/put refusal · corrupt-entry
  refusal · secret-service outage refusal · empty-passphrase detection.
- `vault/service.test.ts` (+2): locked backend refuses `addKey` with no
  metadata row · wrong-passphrase restart refuses reads.
- `api/vault-routes.test.ts` (+1): locked vault → HTTP 503 `unavailable`,
  status reports locked, nothing stored, secret never echoed.

## Failure-matrix summary (all cells exercised)

| Failure | Port (`SecretStore`) | Service | HTTP | Live serve+CLI |
|---|---|---|---|---|
| Locked (no passphrase) | refuse get/put, no write ✓ | addKey refuse, 0 rows ✓ | 503 ✓ | A: 503, list empty ✓ |
| Empty passphrase | locked ✓ | — | — | D: unavailable/503 ✓ |
| Wrong passphrase (existing key) | refuse get ✓ | verify/vaultSecrets refuse ✓ | — | B: verify 503 ✓ |
| Wrong passphrase (import bundle) | — | refuse, unchanged ✓ | 400 ✓ | B: import 400 ✓ |
| Corrupt `.enc` entry | refuse, secret-free ✓ | — | — | — (port-level) |
| Secret-service outage post-detect | refuse put/get/remove ✓ | — | (503 by mapping) | env-forced fallback ✓ |
| No controller | — | — | — | E: CLI exit 4 ✓ |

## Remaining unknowns (honest limits)

- **macOS Keychain locked / Windows DPAPI bad-corpus cells** remain
  CI-only (`sandbox-os` job): this host is Linux with no `secret-tool`.
  The port contract they share (refuse + change nothing + no echo) is
  pinned here; the OS-specific locked-keychain UI prompt is not.
- **Provider outage / bad provider credential** (MATRIX row 6's other half)
  is *not* in this pack: `verify` runs against a live provider only via
  the M9-03 `testConnection` seam, whose stub records `unknown`. A
  live-provider bad-credential run needs a disposable fake provider
  endpoint — recommended as a follow-up IMPL, not silently claimed here.
- `typecheck`/`lint` could not execute in this worktree (binaries absent);
  the architect's integration gate should run them.

## Files in this pack

- `REPORT.md` — this report.
- `run-matrix.mjs` — reproducible live exercise (disposable homes only;
  exits 0 on PASS). Run:
  `~/.nvm/versions/node/v24.21.0/bin/node docs/research/evidence/vault-failure-matrix-2026-12-13/run-matrix.mjs`

Test extensions (outside the pack, in the existing suites):
`packages/devweft/src/vault/vault.test.ts`,
`packages/devweft/src/vault/service.test.ts`,
`packages/devweft/src/api/vault-routes.test.ts`.
