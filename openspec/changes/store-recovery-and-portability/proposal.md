# Proposal

## Why

The pre-migration snapshot gives every upgraded store a recovery copy, but a
user cannot yet reach it: there is no rehearsal before an upgrade, no fallback
when the live store is damaged, no way to see or prune snapshots, no health
check, no portable export, and no guard against a second controller on the same
home. A copy nobody can find, verify or restore is only half a safety net. This
change completes the recovery story and adds the platform checks that prove it
on Windows and macOS, not just one Linux box.

## What Changes

- **Upgrade rehearsal.** `devweft backup rehearse` migrates a throwaway copy and
  reports the result; the live store is never touched.
- **Fallback recovery.** `devweft backup recover --yes` keeps the damaged file
  beside the store (`<store>.damaged-<time>.db`) and restores the newest
  verified snapshot.
- **Snapshot inventory and retention.** `devweft backup snapshots` lists
  snapshots with a verification verdict; `devweft backup prune --keep <n>`
  keeps the newest ones and never below one.
- **Health check.** `devweft store check` reports schema version, integrity,
  foreign keys, sizes, evidence files that have no row or no file, and the
  snapshots beside the store.
- **Compaction.** `devweft store compact` truncates the WAL and runs `VACUUM`.
- **Portable export and import.** `devweft store export <dir>` writes every
  table as JSON Lines beside a manifest; `devweft store import <dir>` rebuilds
  a store from it. No lock-in to one SQLite file.
- **One controller per home.** `serve` takes a lock file with its pid and
  refuses a second controller; a lock left by a dead process is replaced.
- **Read-only recovery surfaces.** `GET /v1/recovery` (read scope), a Web panel
  in Settings and a TUI `recovery` palette overlay show the same report and the
  exact restore command. Restoring stays a CLI action with the controller
  stopped, so no surface mutates a live store.
- **doctor** gains a Recovery section (store status, newest verified snapshot).
- **Platform CI.** A Linux job with real bubblewrap runs the sandbox and store
  recovery suites; the macOS/Windows job runs the store backup, recovery and
  portability suites on the real OS.
- **Performance gate.** `npm run perf:gate` measures store open, event insert,
  health check and snapshot listing; it enforces only owner-set budgets and
  prints measured values while none are recorded (OA-34 posture).

No new dependency (ADR-028). Everything uses Node built-ins and the existing
store.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `store`: rehearsal, fallback recovery, snapshot inventory and retention,
  health check, compaction, portable export/import, and the controller lock.
- `client-api`: the read-only `GET /v1/recovery` route.
- `ci-gates`: real-OS store suites and a bubblewrap-hosted isolation job.

## Impact

- **Code:** `store/{recovery,portable,controller-lock}.ts`, `store/index.ts`,
  `cli/{backup,store,serve,doctor,index,tui}.ts`, `api/api.ts`, `tui/{recovery,
  model,app}.ts`, `web/{recovery-view,recovery-panel,main}.tsx`, `scripts/
  perf-gate.ts`, `.github/workflows/ci.yml`, `package.json`.
- **Docs:** `docs/operations/BACKUP-RESTORE.md`, `FIRST-10-MINUTES.md`,
  `MANUAL-TEST-GUIDE.md`, `README.md`.
- **Disk:** snapshots still cost one store copy per version crossed; pruning
  and compaction are now reachable.
- **No owner-only item.** No spend, no new dependency, no publishing. CI uses
  free GitHub runners.

## Traceability

- **PRD:** DW-009, DW-024, DW-010 (single writer), DW-002 (diagnostics).
- **ADRs:** ADR-017, ADR-018, ADR-028, ADR-032, ADR-035 (no telemetry).
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** upgrade with user data; failed upgrade recovery;
  second controller on one home.
- **Programme:** follow-up to the 2026-12-18 production-readiness review (F3)
  and the store snapshot change.

## Owner approval

None required. Routine proposal; the lease holder may approve and apply it.

## Out of scope

- Archive import for packs (frozen by OA-32/ADR-043: folder-only import).
- Signed releases (OA-9) and any paid service.
- Encrypting the store or its snapshots.
- Automatic deletion of snapshots without an operator command.
- In-app restore while the controller runs: deliberately refused.
