## 1. F2 worker network policy (owner decision)

- [x] 1.1 Record the owner decision (keep open L1 egress, no allowlist for 0.1) in ADR-022 and the evidence note; L2 stays sealed.
- [x] 1.2 Confirm `worker-sandbox` already specifies and tests L1 network allowed and L2 network blocked; no spec change needed.

## 2. F3 backup and restore

- [x] 2.1 Add `store/backup.ts` (`createBackup` with `VACUUM INTO` + integrity check + SHA-256 sidecar + mode 0600, `verifyBackup`, `restoreBackup`, `inspectStoreFile`, `defaultBackupFile`) and export it from `store/index.ts`.
- [x] 2.2 Add `devweft backup create|verify|restore` in `cli/backup.ts` and wire it into `cli/index.ts` (usage, per-command help, switch).
- [x] 2.3 Add `store/backup.test.ts` (online backup, verify, restore into fresh home, tampered backup refused, existing target refused) and `cli/backup.test.ts`.
- [x] 2.4 Add `scripts/backup-restore-drill.ts` + `npm run backup:drill` and run it; record the output in `docs/operations/BACKUP-RESTORE.md` and `PILOT-FIXES.md`.
- [x] 2.5 Write `docs/operations/BACKUP-RESTORE.md`: scope, schedule, off-machine copy, pre-upgrade backup and rollback, restore steps, drill, RPO/RTO marked pending owner confirmation.

## 3. F10 secret scan

- [x] 3.1 Scan every text file (tests and research evidence included); keep skipping only binary files, `.git`/`node_modules` and the scanner's own files.
- [x] 3.2 Allow known fake fixture values by exact path + rule + SHA-256 of the matched text in `scripts/secret-scan-allowlist.json` (46 entries); hash-only, no plaintext.
- [x] 3.3 Update `scripts/secret-scan.test.ts`: canary in a test file and in evidence is reported; an allowlisted value passes and the same value in another file is reported; a different value in the allowed file is reported.
- [x] 3.4 `node scripts/secret-scan.ts` exits 0 on the repo; scanner test suite passes (15/15).

## 4. F11 event history indexes and retention

- [x] 4.1 Migration 25 adds `events_project_id_idx`, `events_task_id_idx`, `events_project_kind_created_idx`, `events_created_at_idx` (with `CREATE TABLE IF NOT EXISTS events` for old synthetic fixtures).
- [x] 4.2 Add `Store.pruneEvents(before)` (one transaction, appends one `events-pruned` audit event when rows are deleted) and `devweft events prune --older-than-days <n> --yes`.
- [x] 4.3 Tests: migration 25 exists and the history and prune queries use their indexes; prune deletes only old events and records the audit event; CLI refuses without `--yes` or a valid day count.
- [x] 4.4 Update schema-version assertions in store/learning tests from 24 to 25.
- [x] 4.5 Document retention behavior and suggested default policy (pending owner confirmation) in `BACKUP-RESTORE.md`.

## 5. F9 release path and F12 platform claims

- [x] 5.1 Add `.github/workflows/release.yml`: `v*` tags and `workflow_dispatch`; Node 24 gates (lint, typecheck, web build, licence check, secret scan), release artefacts, Node 26 SEA build and smoke tests, one sorted `SHA256SUMS`, unsigned GitHub Release on tags. Uses only the SHA-pinned checkout/setup-node actions already used by CI.
- [x] 5.2 Align docs: `SEA-PACKAGING.md` (no npm package is published; package is private; tagged artefacts are unsigned), `RELEASE-0.1-RUNBOOK.md` (workflow, owner-held signing/npm, supported platforms), README known limits and feature table.
- [x] 5.3 Add a workflow test for `release.yml` (tag trigger, pinned actions only, Node 24 + Node 26, checksums, no `secrets.` usage, no npm publish).

## 6. Validation

- [x] 6.1 `openspec validate production-pilot-readiness --strict` and `openspec validate --all --strict`.
- [x] 6.2 `npm run lint`, `npm run typecheck`, `node scripts/secret-scan.ts`, `node scripts/check-boundaries.ts`, targeted tests, `npm run backup:drill`, `npm run release:check`.
- [x] 6.3 Update `PILOT-FIXES.md`, `FIXES.md`, `REPORT.md` follow-up line, `PROJECT-STATUS.md`, `SESSION-HANDOVER.md` with commands run and limits.
