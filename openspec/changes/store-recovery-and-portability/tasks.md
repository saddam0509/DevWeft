# Tasks

Implemented in the same session as this proposal (chat branch, then
`dev`); each task names the files it touched and the proof.

## 1. Store recovery and portability modules

- [x] 1.1 `packages/devweft/src/store/recovery.ts`: `listPreMigrationSnapshots`, `prunePreMigrationSnapshots`, `rehearseMigration`, `recoverStoreFromSnapshot`, `checkStore` (with evidence gaps), `compactStore`; proof `store/recovery.test.ts` (10 tests, all pass)
- [x] 1.2 `packages/devweft/src/store/portable.ts`: `exportStore`, `importStore`, `readExportManifest` (JSON Lines + manifest; seed-row conflict handled); proof same test file (round trip, refusals)
- [x] 1.3 `packages/devweft/src/store/controller-lock.ts`: `acquireControllerLock`, `readControllerLock`, `ControllerLockError`; proof same test file (live refused, stale replaced)
- [x] 1.4 `packages/devweft/src/store/index.ts` exports all of the above
- [x] 1.5 `openStoreWithRecovery`: a store that will not open falls back to the newest verified snapshot, keeps the damaged file, and reports both paths; `serve` prints them and `DEVWEFT_AUTO_RECOVER=0` disables it; proof `store/recovery.test.ts` (2 tests)
- [x] 1.6 Snapshot ledger decision (design D9): no table; the files are verified and authoritative, so a table could only drift

## 2. CLI

- [x] 2.1 `packages/devweft/src/cli/backup.ts`: `snapshots`, `prune --keep`, `rehearse`, `recover --yes`
- [x] 2.2 `packages/devweft/src/cli/store.ts`: `check`, `compact`, `export <dir>`, `import <dir> [--force]`; `cli/index.ts` dispatch + help
- [x] 2.3 `serve.ts` takes the controller lock before opening the store and refuses a second controller
- [x] 2.4 `doctor.ts` Recovery section (text + JSON), failing exit on a damaged store; existing doctor tests pass
- [x] 2.5 Proof: `cli/store-recovery.test.ts` (snapshots/prune/rehearse/recover, check/compact/export/import) pass

## 3. Surfaces

- [x] 3.1 `api/api.ts` + `api/index.ts`: read-scope `GET /v1/recovery` with `RecoverySeam` (501 unwired, 503 throwing, 401 no token); proof `api/recovery-route.test.ts` (4 pass)
- [x] 3.2 `serve.ts` wires the seam to `checkStore` (read-only)
- [x] 3.3 Web: `web/recovery-view.ts`, `web/recovery-panel.tsx`, mounted in Settings (`main.tsx`); proof `web/test/recovery-view.test.ts` (4 pass); `web:size` ok; browser visual check not run in this sandbox
- [x] 3.4 TUI: `tui/recovery.ts` renderer, palette `recovery` overlay (`model.ts`, `app.ts`, `pure.ts`, `cli/tui.ts`); proof `tui/recovery.test.ts` + `tui/recovery-key.test.ts`; full TUI suite 275/275 pass

## 4. CI and performance gate

- [x] 4.1 `.github/workflows/ci.yml`: isolation job on Ubuntu with bubblewrap (sandbox + store recovery suites + drill); macOS/Windows job runs the real-OS store suites
- [x] 4.2 `scripts/perf-gate.ts`, `scripts/perf-gate.test.ts`, `package.json` `perf:gate`, CI step; report-only with no budget (OA-34)
- [x] 4.3 `npm run perf:gate` exits 0 and prints storeOpenMs, insertEventsMs, checkStoreMs, listSnapshotsMs

## 5. Docs

- [x] 5.1 `docs/operations/BACKUP-RESTORE.md`: rehearsal, fallback recovery, snapshot list/prune, store check/compact, export/import, controller lock
- [x] 5.2 `docs/operations/FIRST-10-MINUTES.md`, `README.md`, `docs/operations/MANUAL-TEST-GUIDE.md`: short pointers to the new commands and the automatic snapshot

## 6. Verification

- [x] 6.1 `npm run typecheck` exit 0; `oxlint --deny-warnings packages/devweft/src packages/web/src scripts` → 0 warnings, 0 errors on 754 files; store suite 167/167; targeted suites 25/25; TUI 275/275; Web 791 pass / 5 skip
- [x] 6.2 `openspec validate store-recovery-and-portability --strict` valid; `--all --strict` 66/66
- [x] 6.3 Windows run (2026-12-28, Windows 11, Node 24): store suites + `cli/store-recovery.test.ts` 176/0; live `store check`, `backup create/verify/restore --force`, `store export`, `backup rehearse` all ok on a scratch home
- [ ] 6.3b macOS run (owner)
- [x] 6.4 Record results in PROJECT-STATUS.md and SESSION-HANDOVER.md

## Out of scope (blocked by owner decision)

- Item 12 archive import for packs: blocked by OA-32 / ADR-043 (pack format
  frozen, folder-only import). Not implemented; folder import stays as shipped.
- Item 11 release signing: owner decision, skipped as instructed.

## Workflow follow-up

- Archive after review, then `openspec validate --all --strict` must be clean.
