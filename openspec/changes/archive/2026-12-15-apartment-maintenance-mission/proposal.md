# Proposal

## Why

The `learning-paths` mission engine is only proven by one complete mission. The flagship slice (`apartment-maintenance-001`, "A Better Place to Live") needs its own specification: the reference solution a learner can reach, the synthetic fixtures, the AM-01..AM-10 acceptance suite, and the restore test that makes the flagship real rather than a slideshow. This change specifies that slice; it builds on the unarchived `learning-paths` change and adds requirements to the same capability without repeating them.

## What Changes

- **Roles and permissions.** Resident, manager and committee member roles; the technician is recorded by the manager in the MVP. Role permissions are enforced on the server and in storage policy, not only hidden in the UI (AM-02).
- **Complaint lifecycle.** `submitted → acknowledged → assigned → in-progress → resolved → closed`, with explicit `cancelled` and `reopened` transitions, overdue/no-show handling, follow-up deadlines kept separate from status, and an audit record of who changed what and when.
- **Money.** Amounts stored as integer minor units with a currency, never as floating point.
- **Synthetic fixtures.** The brief §4.1 chat events (4B water pump, 7A lift, no-show technician, unfinished work, committee cost report) as fictional, deterministic records.
- **Reference path.** A local-first PWA with a local server and SQLite and server-side role checks; an encrypted export with checksum plus a tested restore. Google Drive is an optional backup destination only and Google Sheets an optional committee-report export only. Any hosted path is optional, documented and needs explicit approval.
- **Acceptance suite and simulations.** AM-01..AM-10 as deterministic scenarios runnable with fixtures, a synthetic clock and no network; fault simulations (no-show, duplicate submission, accidental deletion with restore, role-bypass attempt) in disposable fixtures with reset (QA-17).
- **Safety notice and exclusions.** Urgent hazards go to the building's emergency procedure, not the app. No WhatsApp ingestion and no payment processing in the MVP.

This is a spec-only change: no product code and no mission content files are created here. Implementation follows after `learning-paths` is implemented.

## Capabilities

### New Capabilities

- None. This change extends the capability created by the sibling change.

### Modified Capabilities

- `learning-paths`: adds flagship vertical-slice requirements (roles, lifecycle, money, fixtures, reference path, backup/restore, acceptance suite, simulations, safety) as ADDED requirements. The capability's living spec is created by the unarchived `learning-paths` change; this change adds to it and does not restate its requirements.

## Impact

- **Code:** none in this change. Future implementation touches the mission pack (`missions/apartment-maintenance-001/`), the reference solution and its acceptance harness, and reuses the `learning-paths` checks, Store-backed progress and EvidenceStore. No new DevWeft module is introduced.
- **No new dependency** is introduced by this spec. The reference stack (PWA, local server, SQLite) is the learner-project path already settled as a candidate in `learning-paths` design D7; any future dependency in the learner project follows its own licence review (ADR-028).

## Traceability

- **PRD:** DW-026, DW-022, DW-023.
- **ADRs:** ADR-021, ADR-026 (evidence), ADR-028, ADR-035, ADR-036.
- **Source requirements:** owner brief `docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md` §4.1–§4.5 (story, roles and MVP, chapters, reference path, AM-01..AM-10), §8.3 (simulations), QA-09, QA-10, QA-13, QA-17.
- **Plan:** `docs/planning/LEARNING-EXPANSION-PLAN.md` §2.1 (data-store decision) and §3 row R-P05.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** 4 (free-only work), 10 (a real task demonstrates useful output).

## Sequencing and approvals

- **Sequence:** specify now; implement after `learning-paths` is implemented (Phase P implementation also waits for owner acceptance of the Web UI and TUI).
- **Owner:** no approval is required for this spec-only change. Future approvals remain: OA-27 (flagship story text), any hosted deployment, and any new dependency.

## Out of scope

- Product code and mission content files (fixtures, chapters, reference implementation) — specified here, built in the follow-on implementation work.
- WhatsApp ingestion and payment processing (brief §4.2 exclusions; see the safety requirement).
- Mission-engine behaviour already specified by `learning-paths` (pack loading, chapter gating, mentor, presets, offline behaviour).
- The hosted route's provider choice and terms verification at teaching time (the route stays optional and approval-gated).
- Assessment rubrics and portfolio export (R-P06, a later change).
