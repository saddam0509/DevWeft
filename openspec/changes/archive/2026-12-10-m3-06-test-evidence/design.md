# Design: M3-06 test evidence store

## Context

Implements the approved living spec `openspec/specs/test-evidence/spec.md` (14 scenarios, 6 requirements; DW-017, DW-022, DW-023, DW-024; ADR-026, ADR-033). ADR-026 settles the model: "Evidence: screenshots, traces and HAR files are stored with content hashes and linked to the task in the store (ADR-017)"; TECHNICAL-ARCHITECTURE §3 outlines an `evidence` table (task, kind, path, SHA-256, engine) under `<data>/evidence/<sha256>`. The archived browser-evidence contract is `Evidence.record({ taskId, attempt, kind: screenshot|trace|har|log, path }) -> { sha256 }` and check result `{ check, status: passed|failed|unsupported, reason?, evidence: sha256[] }`. This change settles the mechanics for M3-07 (browser manager) to consume; no requirement is refined, so the change declares `skip_specs: true`.

Consumed, verified against source: `createRedactor()`/`Redactor` (`log/index.ts`), `Store.appendEvent/listEvents/getTask` and the task-lease fence `assertFenced` (`store/index.ts`), `DataRoots` (`platform/index.ts`). The store is opened only by the running controller (ADR-017 single writer): this module takes an already-open `Store`; it never calls `openStore`, and no CLI/API surface is added.

## Goals / Non-Goals

**Goals:**

- Every living-spec scenario has a named, deterministic `node:test` test (see the scenario map below).
- Content-hash storage with dedupe, task/attempt linkage as events, tamper-evident verification, redacted text, three-valued check results, failure retention.

**Non-Goals:**

- Browser code, engine selection, or producing checks (M3-07). CLI/API exposure of evidence (later serve wiring).
- Writing the real migration 7 (M3-03, parallel). Support-bundle/doctor inclusion of evidence (logging capability).

## Scenario map (spec → test)

| Living-spec scenario | Covering test (`evidence.test.ts`, `store/evidence.test.ts`) |
|---|---|
| Recording evidence returns its hash | `recording evidence returns its hash (scenario: Recording evidence returns its hash)` |
| Identical content is stored once | `identical content is stored once (scenario: Identical content is stored once)` |
| Evidence is findable by task and attempt | `evidence is findable by task and attempt (scenario: Evidence is findable by task and attempt)` |
| Evidence not linked to the attempt is not claimed | `unrecorded file is not claimed (scenario: Evidence not linked to the attempt is not claimed)` |
| Unchanged file verifies | `unchanged file verifies (scenario: Unchanged file verifies)` |
| Changed file fails verification | `changed file fails verification (scenario: Changed file fails verification)` |
| Missing file fails verification | `missing file fails verification (scenario: Missing file fails verification)` |
| Passing visual check | `passing check result lists evidence (scenario: Passing visual check)` |
| Failing check with evidence | `failing check carries a reason and evidence (scenario: Failing check with evidence)` |
| Unsupported check with reason | `unsupported check carries a reason (scenario: Unsupported check with reason)` |
| Secret in a log is redacted before storage | `secret in a log is redacted before storage (scenario: Secret in a log is redacted before storage)` |
| HAR header secrets are redacted and the hash verifies | `HAR header secrets are redacted and the hash verifies (scenario: HAR header secrets are redacted and the hash verifies)` |
| Binary screenshot is stored unchanged | `binary screenshot is stored unchanged (scenario: Binary screenshot is stored unchanged)` |
| Evidence kept after a failed check | `evidence kept after a failed check (scenario: Evidence kept after a failed check)` |
| Evidence kept after an engine crash | `evidence kept after an engine crash (scenario: Evidence kept after an engine crash)` |

Deferred: none. The engine-producing half of the check-result scenarios (a real visual check running on a full engine) is M3-07's, but the result-class contract itself is implemented and tested here; routing scenarios belong to `browser-manager`.

## Decisions

### D1. Module shape: `evidence.ts` + `index.ts`, factory over injected deps

`createEvidenceStore({ store, dataRoot, redactor, now? })` returns `{ record, verify, listForAttempt, checkResult }`. This mirrors the `createLogger`/`createSandboxBackend` factory pattern and makes the store/redactor/clock injectable in tests — no globals, no `openStore` call. `record`, `verify`, `listForAttempt` are synchronous (local fs + SQLite are synchronous in this codebase; `node:sqlite` `DatabaseSync` forces sync store calls). Sync is also what makes D3's atomicity simple.

### D2. Kinds and textuality: closed union, three textual kinds

`EvidenceKind = 'screenshot' | 'trace' | 'har' | 'log' | 'other'`. `log`, `har` and `trace` are textual (redacted before hashing); `screenshot` and `other` are stored byte-for-byte. The living spec names "logs and trace or HAR text" as textual and screenshots as binary, so this classification is spec-derived, not invented. An unknown kind is refused (`EvidenceError`) — closed union at the boundary, no silent pass-through. Binary evidence that merely *looks* textual is the caller's classification error; the design records the risk.

### D3. Storage: write file, then row + event in one store transaction

Per recording: (1) bytes = redacted UTF-8 for textual kinds, raw bytes otherwise; `sha256 = SHA-256(bytes)`. (2) Store the file at `<dataRoot>/evidence/<sha256>` **only when absent** (dedupe; identical content is one file by construction). (3) Insert the `evidence` row and append the `evidence-recorded` event inside one `store.withTransaction` so the row and its audit event commit or roll back together. Failure ordering:

- If the file write fails, nothing is recorded (no row, no event).
- If the transaction fails after the file landed, the file is an orphan content-addressed blob: unreferenced, never listed (the spec's "not linked, not claimed" scenario is exactly this state), and harmless because content addressing makes it idempotent to re-record. No compensating delete (a concurrent recording of the same content may legitimately own that file — deleting would race).
- The `evidence` row is the durable link; the event is the audit trail (D4). Both are written in the same transaction, so they cannot disagree.

File publication is atomic: write to `<evidenceDir>/.tmp-<sha256>-<random>` then `renameSync` into place (same filesystem). A crash mid-write leaves at most a `.tmp-` file, never a truncated `<sha256>` file that verification would then hash. Mode: evidence files are created `0600` (owner-only) on POSIX — screenshots/logs can show secrets on screen (archived browser design risk) and the store file itself is `0600`; evidence deserves the same. Directories `0700`, mirroring the store's own creation discipline.

### D4. Linkage: `evidence` row **and** `events` row, both required

Migration 8 creates `evidence(id PK, project_id NOT NULL, task_id NOT NULL REFERENCES tasks(id), attempt INTEGER NOT NULL, kind TEXT NOT NULL, sha256 TEXT NOT NULL, size INTEGER NOT NULL, engine TEXT, recorded_at INTEGER NOT NULL)` with indexes on `(task_id, attempt)` and `sha256`. The living spec requires linkage "as an event in the `events` table (capability `task-lifecycle`)", so `record` appends an `evidence-recorded` event `{ taskId, attempt, kind, sha256, size, engine? }` in the same transaction as the row insert. The row is the queryable link (`listForAttempt` filters it); the event is what a reviewer replaying the task timeline sees. Neither alone satisfies the spec: row-only fails "as an event"; event-only loses the typed, indexed record. `checkpoints.evidence_ref` (pre-existing) is untouched — it is a free-text worker reference, not this registry.

`listForAttempt(taskId, attempt)` returns the rows for exactly that attempt ordered by `(recorded_at, id)`; a file present on disk without a row is never synthesised into a listing. Recording for an unknown task is refused by the FK (`FOREIGN KEY` from the store) — the store surfaces it, the module does not pre-check.

Store accessors (migration 8, keeping shared-file edits in separate functions): `insertEvidence(input)` (inserts only; joins a caller transaction like `insertReview`) and `listEvidenceForAttempt(taskId, attempt)`, plus `getEvidence(id)`/`evidenceByHash(sha256)` reads used by verification tests and later wiring. Types `StoredEvidence`/`InsertEvidenceInput` follow the existing `Stored*`/`Insert*` shapes.

### D5. Verification: `ok | tampered | missing`, never throws on mismatch

`verify(stored)` (accepts a `StoredEvidence` or its id) recomputes SHA-256 over the file at `<dataRoot>/evidence/<sha256>` and returns `{ status: 'ok', sha256 }`, `{ status: 'tampered', expected, actual }`, or `{ status: 'missing', expected }`. A hash mismatch or absence is a *result*, not an exception — the spec says verification "reports" it. Genuinely exceptional conditions (evidence dir not a directory, row id unknown) still throw `EvidenceError`. `verify` takes no token: verification is a read, safe after the attempt ends.

### D6. Migrations 7 (placeholder) and 8

`MIGRATIONS` gains version 7 as the marked no-op `-- M3-03 placeholder (see ADR …)` / `SELECT 1;` and version 8 creating the `evidence` table. Rationale: migration numbers are reserved per task (DEVELOPMENT-PLAN: 7 skill intake, 8 test evidence); skipping 7 would break the contiguous-chain invariant the migration tests assert (`[1..LATEST]`), and numbering 8 without 7 would leave a gap the runner's `version <= current` skip would silently tolerate but no test could assert. The placeholder keeps the chain contiguous and honest: the comment names M3-03, and the architect replaces the SQL at integration **only if** no database carrying the placeholder has shipped — in tests/CI databases it is recreated each run, so replacement is safe; if a placeholder-applied database ever reaches a user, M3-03 must ship its tables as version 11 instead (recorded here so integration decides with eyes open). `LATEST_SCHEMA_VERSION` becomes the last migration's version automatically; tests use it and never pin a number.

### D7. Check results: validated constructor, optionally recorded

`checkResult({ check, status, reason?, evidence? })` returns a frozen `CheckResult` `{ check, status, reason: string | null, evidence: string[] }` and refuses (`EvidenceError`): blank `check`; any `status` outside `passed|failed|unsupported`; `failed`/`unsupported` without a non-blank `reason`; `passed` with a reason; malformed evidence hashes (not 64 lowercase hex — and, when a store is bound, hashes not present in `evidence` rows are refused too: a result may only rely on evidence that was recorded). Reason text passes through the redactor when one is bound, since reasons routinely quote log lines. With `recordCheckResult: true`-style opt-in absent, results are *values* M3-07 will persist as events; this change does not invent a `check_results` table the spec never asked for. The constructor is the enforcement point the scenarios test ("the result is `unsupported` with a reason" — a reasonless unsupported cannot be constructed).

### D8. Redaction: reuse `Redactor`, no new shapes

Textual evidence is decoded as UTF-8 with replacement, passed through the injected `Redactor.redact`, then hashed/stored — so the recorded hash always matches the stored bytes (spec's core invariant). Registered secrets redact exactly; built-in shapes (bearer, `sk-…`, `ghp_…`, private keys…) redact by shape. HAR `Authorization`/`Cookie` headers: registered-secret values redact exactly (exact match runs before shapes, so `Bearer <registered>` becomes `Bearer [REDACTED:secret]`); an unregistered `Bearer …` value redacts by shape; an arbitrary unregistered `Cookie: session=…` value is *not* structurally parsed — the shared redactor is the contract (ADR-033), and HAR-structural redaction is out of scope here (recorded as a risk for M3-07, which produces HARs). When no redactor is injected, a default `createRedactor()` is created — textual evidence is **never** stored unredacted by omission.

### D9. Failure retention: nothing deletes evidence

There is no delete path in this module. `recordCheckResult` with `failed`, attempt interruption (`interruptAttempt`), lease expiry and process restart touch neither `evidence` rows nor files; the "engine crash" scenario is tested as: record, close/reopen the store, simulate the attempt failing (status change via the existing guarded paths), then list + verify. Retention/pruning policy is a later task; absence of deletion is the safe default.

### D10. Fencing: record is attempt-scoped, verified by a live lease when present

Recording evidence for an attempt is a fenced write in spirit (ADR-017): a stale worker must not attach evidence to an attempt it no longer owns. `record` accepts optional `{ owner, token }`; when supplied, `store.assertFenced(taskId, owner, token)` runs **inside** the same transaction as the row+event insert (the M1-12 contract: BEGIN IMMEDIATE; check lease; write), so a refusal rolls back both and records one `stale-writer` event via the store's existing machinery. When owner/token are omitted (e.g. controller-side recording after a check completes), the write is unfenced — the caller is `devweft serve`, the single writer. M3-07 decides which path browser checks use; this change provides both and tests the fenced refusal.

## Platform differences (ADR-023)

- **Linux (Tier 1):** evidence dir/files `0700`/`0600`; atomic rename within one directory is POSIX-atomic. All tests run here.
- **macOS (Tier 1):** same syscalls and modes; `rename` over an existing destination is atomic on APFS. No code difference; unverified per-release until CI (recorded, not assumed).
- **Windows (Tier 2):** POSIX mode bits are ignored (no `chmod` — guarded by `process.platform !== 'win32'`, mirroring `openStore`); ACLs inherit from the data root. `renameSync` onto an existing file fails on Windows (libuv `MoveFileEx` without `MOVEFILE_REPLACE_EXISTING` semantics differ), which is safe here: publication checks existence first and rename only targets an absent path; a racing duplicate surfaces as an error the caller may retry (content addressing makes retry idempotent). Case: SHA-256 hex is lowercase-only by construction, and NTFS is case-insensitive but the names we generate are already canonical. Path separators only via `node:path` `join` — never string-concatenated.

## Alternatives considered

- **Event-only linkage** (no `evidence` table) — rejected: the spec's listing scenario needs attempt-scoped queries, and TECHNICAL-ARCHITECTURE §3 outlines the table; filtering JSON payloads per attempt is fragile.
- **Row-only linkage** — rejected: violates the spec's "as an event in the `events` table" clause; reviewers replay events.
- **Store blobs in SQLite** — rejected: ADR-026/ARCHITECTURE put artefacts at `<data>/evidence/<sha256>`; screenshots/traces are large; SQLite would bloat the WAL store.
- **Hash-then-redact** — rejected by the spec itself: the recorded hash must be of the stored bytes.
- **`check_results` table now** — rejected: no living-spec requirement for persisted check rows; M3-07 owns check production and can own persistence shape.
- **Verify throws on mismatch** — rejected: the spec makes tamper/missing reportable outcomes reviewers must see, not exceptions.

## Risks / Trade-offs

- [Screenshot pixels can show secrets; they cannot be redacted] → Accepted per archived browser design: test credentials only from approved scope (M3-07), evidence `0600` local-only, hash recorded so substitution is detected.
- [Unregistered HAR cookie values survive (not a registered secret, no known shape)] → Shared-redactor contract (ADR-033) is the boundary; M3-07 registers produced credentials and should treat HARs as sensitive. Structural HAR redaction is a follow-up, named.
- [Orphan `.tmp-` or unreferenced blob files accumulate] → Content-addressed and never listed; bounded by recorded evidence volume. Cleanup policy deferred explicitly (Non-Goals).
- [Placeholder migration 7 applied to a user database before M3-03 lands] → Comment names M3-03; integration rule in D6 (replace only pre-shipping, else M3-03 ships v11). Release 0.3 integrates M3 tasks in wave order before shipping.
- [A result lists a hash whose file was later tampered] → `checkResult` validates hashes at construction; `verify` remains the ongoing integrity check. Tampered evidence is reported, never silently accepted.

## Migration Plan

Forward-only, per ADR-017: fresh databases apply 1–8; existing databases apply 7 (no-op) then 8 (`CREATE TABLE evidence` + indexes) in their own transactions. Rollback = deploy previous code against a database that has not passed version 6 (the store already refuses newer databases). No data migration: `evidence` starts empty; pre-existing `checkpoints.evidence_ref` text is left untouched.

## Open Questions

None blocking. Settled here: textual-kind classification (D2), placeholder replacement rule (D6), unfenced recording path (D10), no `check_results` table (D7). Deferred by design: check-result persistence and HAR production (M3-07), retention/pruning and support-bundle inclusion (logging/doctor follow-ups), CLI/API exposure (serve wiring).
