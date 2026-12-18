## Why

The 2026-12-18 production-readiness review listed six open findings after the release-blocker fixes: F2 (worker network default), F3 (no backup/restore path), F9 (release/publication path incomplete), F10 (secret scanner skipped tests and evidence), F11 (event history indexes/retention) and F12 (CI platform claims). The owner decided on 2026-12-18: keep open worker network access (F2), and finish the rest.

## What Changes

- **F2 — decided, no code change:** the owner keeps open egress at L1. ADR-022 is reaffirmed and the residual risk is recorded. L2 stays sealed. No allowlist is built.
- **F3 — backup/restore:** `devweft backup create|verify|restore` over SQLite `VACUUM INTO` with `PRAGMA integrity_check`, a SHA-256 sidecar, mode `0600` files and restore into a fresh `--home` (or `--force`) after verification. Adds `scripts/backup-restore-drill.ts` and the `BACKUP-RESTORE.md` runbook (scope, schedule, upgrade and rollback, drill).
- **F9 — release path:** tag-driven `.github/workflows/release.yml` runs the gates, builds the release artefacts and the SEA binary, smoke-tests the binary, writes one sorted `SHA256SUMS` and attaches an unsigned GitHub Release. npm publication stays off (`private: true`) and signing stays owner-held (OA-9); docs match this.
- **F10 — secret scan:** every text file, including `*.test.ts` and research evidence, is scanned. Known fake fixture values are allowlisted by exact path, rule and SHA-256 of the matched text in `scripts/secret-scan-allowlist.json` (no plaintext secret). A canary in a test or evidence file fails the scan.
- **F11 — event history:** migration 25 adds four `events` indexes; `Store.pruneEvents(before)` deletes old events in one transaction and records one `events-pruned` audit event; `devweft events prune --older-than-days <n> --yes` runs it. Default is keep-forever with a documented opt-in policy.
- **F12 — platform claims:** README and release docs state that full checks, release builds and smoke tests run on Ubuntu only; macOS and Windows CI jobs cover subsets; Windows is L0 only.

## Capabilities

- `store` ADDED: event history indexes and retention prune.
- `cli` ADDED: backup create/verify/restore and events prune commands.
- `repository-build` MODIFIED: secret scan covers every text file with a hashed allowlist; ADDED: tag releases build unsigned checksummed artefacts.
- `worker-sandbox` unchanged: L1 network allowed is already specified and tested.

## Impact

- **Code:** `store/store.ts`, `store/backup.ts`, `store/index.ts`, `cli/backup.ts`, `cli/events.ts`, `cli/index.ts`, `scripts/secret-scan.ts`, `scripts/secret-scan-allowlist.json`, `scripts/backup-restore-drill.ts`, `.github/workflows/release.yml`, package script `backup:drill`.
- **Dependencies:** none.
- **Data:** additive migration 25 (indexes only); pruning is explicit and opt-in; backup works on a copy and is online-safe; restore requires a verified backup.
- **Owner items still open:** OA-9 signing keys, npm publication decision, RPO/RTO confirmation, OA-11/OA-15/OA-17 acceptance, OA-32 pack freeze.

## Traceability

- **PRD:** DW-003, DW-005, DW-009, DW-022, DW-023.
- **ADRs:** ADR-017, ADR-022 (reaffirmed), ADR-028, ADR-032.
- **Report:** F2, F3, F9, F10, F11, F12 in `docs/research/evidence/production-readiness-2026-12-18/REPORT.md`; evidence in `PILOT-FIXES.md`.
