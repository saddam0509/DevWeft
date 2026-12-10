# Proposal

## Why

Browser checks (M3-07) and reviewers need evidence they can trust: artefacts stored by content hash, linked to the task attempt that produced them, verifiable against tampering, and redacted where textual (DW-017, DW-022, DW-023, DW-024; ADR-026, ADR-033). The living `test-evidence` spec is already approved (archived change `browser-evidence`); M3-06 implements it over the store port with migration 8. No requirement changes, so this change declares `skip_specs: true`.

## What Changes

- **New `evidence` module** (`packages/devweft/src/evidence/`, port per ADR-029): records screenshots, traces, HAR files and logs under `<data>/evidence/<sha256>`, deduplicating identical content; returns the SHA-256 of the stored bytes.
- **Textual evidence passes through the shared redactor** (capability `logging`, ADR-033) before hashing and storage, so the recorded hash is of the stored, redacted bytes; binary evidence is stored unchanged.
- **Linkage**: each recording inserts an `evidence` row (migration 8) and appends an `evidence-recorded` event in the `events` table (capability `task-lifecycle`) naming task, attempt and hash; listing a task attempt returns exactly its recorded artefacts.
- **Verification**: recomputes the content hash — `ok`, `tampered` (with the actual hash), or `missing` — and never accepts a mismatch as the recorded evidence.
- **Check results**: a validated value of exactly `passed` | `failed` | `unsupported`, with a reason when not passed and the evidence hashes it relied on.
- **Evidence survives failure**: recording never deletes on check failure or process restart; rows and files persist for review.
- **Store migration 8** plus a **version 7 no-op placeholder** (reserved by parallel M3-03 skill intake) so the chain stays contiguous; the architect replaces the placeholder at integration.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This change implements the approved living `test-evidence` spec as written (`skip_specs: true`); the `evidence` table, accessors and module API are implementation mechanics settled in `design.md`.

## Impact

- Code: new `packages/devweft/src/evidence/` (`evidence.ts`, `index.ts`, `evidence.test.ts`); `packages/devweft/src/store/` (migration 7 placeholder, migration 8, evidence accessors and tests in `types.ts`, `store.ts`, `index.ts`).
- No CLI or API route: the single-writer rule (ADR-017) means only `devweft serve` may open the store and record evidence; exposing it is later serve wiring, not needed by any living-spec scenario.
- No new dependency; Node built-ins only (`node:crypto`, `node:fs`, `node:path`). No network calls; no credentials read or stored.
- Databases created before integration carry the version-7 placeholder row applied (no skill-intake tables); the architect replaces it at integration (design D6).

## Traceability

- PRD: DW-017, DW-022, DW-023, DW-024 (as cited per requirement in `openspec/specs/test-evidence/spec.md`).
- ADRs: ADR-017 (store, single writer), ADR-026 (evidence hashed and linked to the task), ADR-033 (one shared redactor before storage). Also ADR-023 (platform differences, design), ADR-029 (module port shape).
- GitHub issue: #42.
- EXECUTION.md scenario 7 (targeted real tests produce evidence; unsupported tests explicitly marked).
- Living specs implemented: `test-evidence` (all 14 scenarios); consumed: `task-lifecycle` (events table), `logging` (redactor), `store` (migrations/accessors).
- Depends on: M1 (store port, redactor, platform roots). Parallel: M3-03 reserves migration 7.

## Out of scope

- Browser engines, capability routing and check production (M3-07, depends on this task); engine adapters wait for OA-14.
- CLI commands and loopback API routes for evidence (later serve wiring).
- Persisting check results beyond the evidence events (M3-07 owns producing checks).
- HAR-structural redaction beyond the shared redactor; evidence retention/pruning policy.
- Editing ADRs, `openspec/specs/`, status or handover files (architect at integration).

## Owner approval required

None: no new dependency, ADR change, spend, install or GitHub setting. Application development under the granted integration-first strategy (ADR-038).
