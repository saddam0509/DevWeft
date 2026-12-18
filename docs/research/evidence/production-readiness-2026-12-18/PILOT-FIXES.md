# Production pilot fixes — 2026-12-18

Follow-up to [REPORT.md](REPORT.md) and [FIXES.md](FIXES.md). OpenSpec change: `openspec/changes/production-pilot-readiness/`. Owner decisions on 2026-12-18: keep open worker network access (F2); do F3, F9, F10, F11, F12; commit and push.

## Status of the remaining findings

| Finding | Status | Change | Evidence |
| --- | --- | --- | --- |
| F2 worker network default | **Accepted by owner** — no code change | ADR-022 reaffirmed: L1 egress stays open; L2 stays sealed; allowlist is future work | `docs/decisions/ADR-022-WORKER-ISOLATION.md` amendment; `worker-sandbox` already specifies and tests L1 reach / L2 block |
| F3 backup/restore | Fixed | `store/backup.ts` (`VACUUM INTO`, integrity check, SHA-256 sidecar, mode `0600`), `cli/backup.ts`, `devweft backup create\|verify\|restore`, `docs/operations/BACKUP-RESTORE.md`, `scripts/backup-restore-drill.ts` | `store/backup.test.ts` 3/3, `cli/backup.test.ts` 1/1, drill output below |
| F9 release path | Partly fixed; owner gates remain | `.github/workflows/release.yml`: tag `v*` runs gates, builds artefacts + SEA on Node 26, smoke tests, one sorted `SHA256SUMS`, unsigned GitHub Release. No npm publish (`private: true`), no signing. Docs aligned. | `scripts/release-workflow.test.ts`; workflow not executed in this VM (no GitHub runner) |
| F10 secret scanner | Fixed | Scans every text file including tests and evidence; allowlist by exact path + rule + SHA-256 of the matched text (`scripts/secret-scan-allowlist.json`, 46 reviewed fake fixture values, hashes only) | `scripts/secret-scan.test.ts` 15/15; `node scripts/secret-scan.ts` exit 0 |
| F11 event history | Fixed | Migration 25 adds four `events` indexes; `Store.pruneEvents(before)`; `devweft events prune --older-than-days <n> --yes`; retention documented, default keep-forever | `events.test.ts` index + prune tests; schema-version test updates |
| F12 platform claims | Fixed as documented limit | README, `SEA-PACKAGING.md`, `RELEASE-0.1-RUNBOOK.md` state Ubuntu-only full checks/release smoke tests, macOS/Windows subsets, Windows L0 only | Doc diff |

## Commands run

- `node scripts/check-boundaries.ts` → ok.
- `npm run lint` → 0 warnings, 0 errors on 768 files.
- `npm run typecheck` → exit 0.
- `node scripts/secret-scan.ts` → `secret scan: ok (no secrets found)`.
- `node --test scripts/secret-scan.test.ts` → 15/15 pass.
- `node --test packages/devweft/src/store/backup.test.ts packages/devweft/src/store/events.test.ts packages/devweft/src/cli/backup.test.ts packages/devweft/src/store/migrations.test.ts` → 18/18 pass.
- `node scripts/backup-restore-drill.ts` → exit 0:

```text
created: tasks=1 events=1 evidence=1 schema=v25
backup ok: /tmp/devweft-backup-drill-L77dFy/backup/devweft.db
restored: tasks=1 events=1 evidence=1 schema=v25
backup restore drill: ok (counts match in a fresh home)
```

- `openspec validate production-pilot-readiness --strict` → valid; `openspec validate --all --strict` → 64 passed, 0 failed.
- `node --test scripts/release-workflow.test.ts scripts/ci-workflow.test.ts` → 9/9 pass.
- `npm run release:check` → `release check: ok (118 bundled component(s), THIRD-PARTY-NOTICES.md fresh, SBOM matches)`.
- `npm run website:test` → 191 pass, 0 fail.
- Not checked: the release workflow on GitHub (no runner here); signed binaries (OA-9); npm publication; a clean full `npm run check` (container lacks `bwrap`; the same seven container-limit failures as `FIXES.md`).

## Limits and open owner items

- Backup covers the store only. Evidence files under `<data>/evidence/`, configuration files and OS keychain keys need separate handling (documented in `BACKUP-RESTORE.md`).
- Restore must run with the controller stopped; `--force` replaces an existing store after verification.
- Event pruning deletes rows permanently and records one `events-pruned` audit event; default policy is keep-forever.
- RPO/RTO and the retention window in `BACKUP-RESTORE.md` are suggested defaults, pending owner confirmation.
- OA-9 signing keys, npm publication decision, OA-11/OA-15/OA-17 acceptance, OA-32 pack freeze remain owner-only.
