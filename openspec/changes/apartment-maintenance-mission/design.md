## Context

`learning-paths` (unarchived) creates the `learning-paths` capability: versioned mission packs with registered checks, evidence-gated chapter progress in the existing Store, local completion without accounts, the mentor contract, presentation-only presets and offline behaviour, plus the flagship mission listed as `apartment-maintenance-001`. Its design D7 sketches the flagship reference path as a candidate. This change specifies the flagship vertical slice itself: the reference solution a learner can reach, the synthetic fixtures, the AM-01..AM-10 acceptance suite and the restore test. Sources: the owner brief (`docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md`) §4 and §8.3, and `docs/planning/LEARNING-EXPANSION-PLAN.md` §2.1 and §3 (R-P05).

## Goals / Non-Goals

**Goals:**

- Settle the flagship domain contract: roles, lifecycle, deadlines, audit, money, fixtures and safety — as testable requirements on the `learning-paths` capability.
- Fix the reference-path boundary (local-first PWA + local server + SQLite, server-side role checks; Drive backup-only; Sheets export-only; hosted optional and approval-gated) so implementation cannot drift into a client-only or spreadsheet-backed store.
- Make the restore test and the AM-01..AM-10 suite deterministic (fixtures, synthetic clock, no network, no paid calls) so chapter 8 and chapter 10 checks can gate on them through the engine's registered checks.

**Non-Goals:**

- No product code and no mission content files in this change (spec only).
- No restatement of `learning-paths` engine requirements (packs, gating, mentor, presets, offline).
- No choice of hosted provider, backend framework or encryption library; those are implementation-time decisions under their own licence review (ADR-028).
- No WhatsApp ingestion, payment processing, emergency dispatch or multi-building support (brief §4.2 exclusions).

## Decisions

### D1. Delta on `learning-paths`, all ADDED

The requirements land as ADDED requirements in `specs/learning-paths/spec.md` of this change. `learning-paths` already states engine-level behaviour (packs, gating, local completion, mentor, presets, offline, flagship listing); this delta adds only flagship-slice behaviour and deliberately does not repeat those statements. Because the capability's living spec does not exist until `learning-paths` archives, both changes stay unarchived together; archiving `learning-paths` first, then this change, composes them in order.

Alternative considered: a new capability (e.g. `apartment-maintenance`). Rejected: the flagship is content and contract within the mission capability, not a separate durable system behaviour; task instructions also name `learning-paths`.

### D2. Roles enforced server-side; technician recorded, not authenticated

Three authenticated roles (resident, manager, committee) with a server-side permission matrix covering every complaint, attachment and expense operation. Storage policy must back the matrix (private attachments, per-resident scoping), per brief §4.4 and AM-02. The technician is a recorded assignment field in the MVP (brief §4.2: manager records assignment, visit and outcome without technician onboarding), so no technician account, invite flow or password surface is specified.

Alternative considered: client-only role hiding. Rejected: AM-02 explicitly requires backend and storage enforcement "not only hidden UI", and a public client-only datastore cannot enforce per-role access (brief §4.4).

### D3. Lifecycle, deadlines and audit are separate concerns

The lifecycle is the six main states plus explicit `cancelled` and `reopened` transitions (brief §4.2). Follow-up deadlines and overdue/no-show are separate fields, never states: a missed visit surfaces as overdue while the complaint stays in its lifecycle state, matching brief §4.2 ("Separate status from follow-up deadlines; do not overload a single state") and AM-03. Every mutation appends an audit entry (actor, role, previous/new values, timestamp); denied access is audited too, without leaking the protected resource. All time-based behaviour reads an injected synthetic clock so AM-03 is deterministic offline.

Alternative considered: overdue as a status value. Rejected: it would corrupt the transition graph (overdue → assigned is not a lifecycle step) and lose the deadline that caused it.

### D4. Money as integer minor units

Expenses are integer minor units plus a currency code; fractional subunit input is rejected and totals are integer sums (brief §4.2). This makes AM-05 (authorised total equals detail) an exact integer check with no floating-point tolerance, runnable in the chapter-8 test gate.

### D5. Reference path: local server + SQLite; Drive and Sheets demoted

The reference solution is a React + TypeScript + Vite PWA talking to a learner-run local server with SQLite (the candidate path from `learning-paths` design D7 and brief §4.4). The local route must demonstrate server-side authorisation; a client-only datastore is refused for anything beyond throwaway demo data. Per the plan §2.1 reconciliation of the owner's "Web app + Sheets/Drive" choice with AM-02: Google Drive is an optional encrypted-backup destination only, Google Sheets an optional one-way committee-report export only, and neither is the live database. The hosted route (static hosting plus a reviewed backend with row-level security) stays optional, documented and approval-gated; its absence never blocks local completion (QA-09). Credentials stay in the learner's own tools, never in DevWeft or the repo.

### D6. Backup means a tested restore

A backup is an encrypted export plus checksum; completion requires restoring into a fresh isolated environment and passing integrity, record-count and key-workflow checks (AM-07). A copied file is not evidence (brief §4.4). The restore runs against a disposable store, so it doubles as the accidental-deletion simulation's recovery path. Failure handling is specified: a checksum failure refuses the restore and leaves the live store untouched.

### D7. Acceptance suite and simulations are chapter checks

AM-01..AM-10 map to deterministic scenarios in this delta (see the traceability table in tasks.md §0). They run with fixtures and a synthetic clock, no network and no inference, so they can back the engine's `tests-pass` registered check in chapters 8 and 10. The four required simulations (no-show, duplicate submission, accidental deletion with restore, role-bypass attempt) run only in disposable fixtures with reset and never touch the live project (QA-17, brief §8.3). QA-13 (true failure display with retest) and QA-09/QA-10 (external-action gating) are specified here because the flagship chapters exercise them; the remaining QA ids belong to `learning-paths` or later changes.

Alternative considered: simulations against the learner's real project with undo. Rejected: brief §8.3 requires disposable fixtures/lab and "never deliberately break a real deployed project".

### D8. Safety notice and exclusions are product behaviour

The emergency-procedure notice is required product surface (submission flow), not documentation decoration: urgent hazards must never be routed into an experimental app (brief §4.2). WhatsApp ingestion and payment processing are excluded from the MVP; invalid uploads and invalid transitions are rejected with feedback and no corruption (AM-09), and an optional-service outage must leave local work intact with the blocker shown (AM-10).

## Risks / Trade-offs

- [The hosted candidate's free-tier terms drift before teaching] → The hosted route stays optional and approval-gated; terms are verified at teaching time (brief §4.4), and local completion never depends on them.
- [Sheets/Drive convenience tempts a spreadsheet-backed build] → The requirement names both as non-live destinations explicitly; AM-02 and AM-05 scenarios fail any build that cannot enforce server-side roles.
- [Encryption-key handling confuses beginner learners] → The restore requirement fixes the observable contract (encrypted export + checksum + proven restore) and leaves the mechanism to implementation; no key material is ever committed or shown in evidence.
- [This delta and `learning-paths` archive out of order] → Both are unarchived; the lead architect archives `learning-paths` first so the living spec exists before these ADDED requirements compose into it.

## Migration Plan

Not applicable (spec-only change; no runtime behaviour ships). Implementation follow-on, after `learning-paths` is implemented: build the reference solution and fixtures under the mission pack, wire the AM suite and simulations as chapter checks, and prove the restore test in chapter 10. Rollback of this spec change is reverting the change folder; nothing else depends on it yet.

## Open questions

- None blocking. The hosted provider, local server framework and encryption mechanism are implementation-time choices that do not change these requirements; the flagship story text approval (OA-27) gates content production, not this specification.
