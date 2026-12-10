# Tasks: M3-06 test evidence store

Implement the living `test-evidence` spec (14 scenarios) in the `evidence` module plus store migration 8. Tests first (`node:test`, next to the code); no version number pinned in tests (use `LATEST_SCHEMA_VERSION`).

## 1. Store: migrations 7 (placeholder) and 8, evidence accessors

- [x] 1.1 Add migration 7 placeholder (`SELECT 1;`, comment naming M3-03) and migration 8 (`evidence` table + `(task_id, attempt)` and `sha256` indexes) in `packages/devweft/src/store/store.ts`; add `StoredEvidence`/`InsertEvidenceInput` to `store/types.ts`, re-export from `store/index.ts`, and add `insertEvidence`, `listEvidenceForAttempt`, `getEvidence`, `evidenceByHash` accessors in separate functions — verify with `store/evidence.test.ts` (chain contiguous to `LATEST_SCHEMA_VERSION`, table/index shape, insert+list round-trip, FK refuses unknown task, `project_id` required).
- [x] 1.2 Run the existing store suites (`migrations`, `accounts`, `catalogue`, `leadership`, `ui-sessions`, `interruption`) to confirm no test pins a schema number and all stay green against v8.

## 2. Evidence module: record, verify, list, check results

- [x] 2.1 Create `packages/devweft/src/evidence/evidence.ts` + `index.ts` (factory `createEvidenceStore`, `EvidenceError`, kinds, `CheckResult` validation) and `evidence.test.ts` with one named test per living-spec scenario (see design scenario map) plus validation edges (unknown kind/status, reasonless `failed`/`unsupported`, `passed` with reason, unknown evidence hash, unrecorded file not claimed) — verify by running `node --test packages/devweft/src/evidence/evidence.test.ts` red first, then green.
- [x] 2.2 Redaction paths: textual kinds (`log`, `har`, `trace`) through the injected `Redactor` before hashing (registered secret + bearer shape), binary stored unchanged, hash always of stored bytes — covered by the log/HAR/screenshot scenario tests in 2.1.
- [x] 2.3 Fencing and retention: owner/token recording asserts the lease fence inside the row+event transaction (stale token refused, counted, `stale-writer` event); evidence rows/files survive a failed check and a store close/reopen — covered by the crash/failure scenario tests in 2.1.

## 3. Gates

- [x] 3.1 `npm run check` green (boundary check + full `node:test` suite) and `openspec validate m3-06-test-evidence --strict` green; paste both summary lines in the worker report.
- [x] 3.2 Lead architect reviews, archives and updates status
