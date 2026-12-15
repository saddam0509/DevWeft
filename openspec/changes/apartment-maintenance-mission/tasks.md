# Tasks

## 0. Traceability (AM-01..AM-10 and QA ids → requirements)

| ID | Requirement in this delta |
|---|---|
| AM-01 | Complaint lifecycle has explicit transitions (scenario "Valid submission is recorded"; unique reference/timestamp are lifecycle fields in design D3) |
| AM-02 | Flagship roles are enforced on the server; Every change leaves an audit record |
| AM-03 | Deadlines stay separate from status |
| AM-04 | Complaint lifecycle has explicit transitions (reopen scenario); Every change leaves an audit record |
| AM-05 | Money is stored as integer minor units; Flagship roles are enforced on the server |
| AM-06 | Fault simulations run only in disposable fixtures (duplicate scenario) |
| AM-07 | Backup and restore are proven, not copied |
| AM-08 | Changed criteria re-verify their evidence |
| AM-09 | Complaint lifecycle has explicit transitions (illegal-transition scenario); Safety notice and MVP exclusions are explicit (invalid-upload scenario) |
| AM-10 | Safety notice and MVP exclusions are explicit (service-outage scenario) |
| QA-09 | Optional external actions stay approval-gated (decline scenario) |
| QA-10 | Optional external actions stay approval-gated (approved-push scenario) |
| QA-13 | Acceptance suite AM-01..AM-10 runs deterministically (failed-check scenario) |
| QA-17 | Fault simulations run only in disposable fixtures |

## 1. Specification (this change)

- [x] 1.1 Create the change with proposal, design and the ADDED-requirements delta for `learning-paths` covering roles, lifecycle, deadlines, audit, money, fixtures, reference path, backup/restore, acceptance suite, simulations and safety; verify `openspec validate apartment-maintenance-mission --strict` passes
- [x] 1.2 Verify every requirement names a PRD/ADR id, is at most 500 characters, and carries at least one deterministic scenario; verify `openspec validate --all --strict` passes

## 2. Reference solution and fixtures (implementation, after `learning-paths`)

- [x] 2.1 Ship the synthetic fixtures (4B water pump, 7A lift, no-show technician, unfinished work, committee cost report) in the mission pack under the `learning-paths` pack loader; verify the discovery chapter shows all five events offline with fictional names only
- [x] 2.2 Build the reference solution: local-first PWA plus local server with SQLite, server-side role checks for resident/manager/committee, manager-recorded technician, lifecycle transitions, separate deadlines and append-only audit; verify AM-01, AM-02, AM-04 and AM-09 (transition) scenarios pass against fixtures with a synthetic clock
  - Server slice (R-P05c): `apartment-reference.ts` — service over `node:sqlite` (complaints, follow-ups, attachments, expenses, append-only `audit_log` with UPDATE/DELETE triggers; role/sequence state survives a reopened file store), fail-closed server directory (caller's role claim ignored; unknown callers refused), explicit lifecycle graph with `allowedNextStatuses` feedback on refusal (AM-09), reopen-by-owning-resident with reason (AM-04), deadlines as separate fields driving derived overdue/no-show (AM-03 basis), manager-only expense recording with the server-side denial 2.3 deferred (AM-02/AM-05), committee-visible audit including denied access (AM-02). Loopback-only HTTP adapter refuses non-loopback binds; tests (12) are green over the service and `fetch` against the real loopback server with the synthetic clock.
- [x] 2.3 Implement integer-minor-unit expenses and the committee month summary (Sheets export optional and one-way only); verify AM-05 totals agree exactly and unauthorised residents are denied
  - Data-only slice (R-P05b): `validateExpense` refuses fractional/negative/zero/mixed-currency amounts before anything is stored (scenario "Floating amount rejected"); `addExpense` rejects duplicate ids; `buildCommitteeMonthSummary` totals only authorised rows by exact integer addition, so the summary total equals the published fixture total 28149 (AM-05). `exportExpenseCsv` renders the one-way Sheets export shape (header + detail rows + TOTAL line) per design D5.
  - Deferred: the live Google Sheets push (the CSV shape is the import contract; the API write needs owner credentials and belongs with the 2.2 reference server). Server-side role denial (AM-02 / "Resident cannot approve expenses") is likewise 2.2's server concern; this module validates and sums only.
- [x] 2.4 Implement the encrypted, checksummed export and restore into a fresh isolated store; verify AM-07 passes (integrity, record counts, key workflows) and a corrupt export is refused without touching the live store
  - Export slice (R-P05d, this task): `apartment-export.ts` — envelope (`kind`/`version`/`exportedAt`/`counts`/`ciphertext` base64/`checksum` SHA-256 over the ciphertext) over a complete store snapshot (`snapshotStore`/`restoreStoreSnapshot` on the R-P05c service, which owns the schema; audit sequence preserved, sequences continue after restore). Encryption reuses the vault port's AES-256-GCM + scrypt (`encryptWithPassphrase`/`decryptWithPassphrase`, Node built-ins only, fresh salt/IV per export). Restore order is the security contract: envelope shape → checksum (constant-time compare, before decryption and before any write) → decrypt → payload shape + expense re-validation through the 2.3 ledger rules → record counts vs header → fresh-target check (absent or empty file only) → transactional load + integrity re-check (restored snapshot byte-identical to payload; failure removes the target). Every refusal is fail-closed and leaves both the would-be target and the live store untouched. Tests (5) green: AM-07 round-trip (integrity, counts 2/1/1/3/10, resolved→reopened + committee summary 28149 + audit + AM-02 scoping on the restored store), per-export randomness, tampered-ciphertext/checksum/counts and wrong-passphrase/malformed refusals, non-empty target untouched; reference/expenses/fixtures tests (35) still green.

## 3. Acceptance suite and simulations (implementation)

- [x] 3.1 Wire AM-01..AM-10 as deterministic offline checks backed by the chapter gates; verify the full suite runs with the network disabled and a forced failure shows true results with a retest path (QA-13)
  - Acceptance slice (R-P05e, this task): `apartment-acceptance.ts` — pure offline suite over the 2.2 reference service, 2.3 ledger and 2.4 export/restore with a synthetic clock and zero network seam (`networkAttempts` counts any invocation, stays 0; AM-10's outage is a counting stub attempted once). Each AM id maps to a real scenario check with bounded evidence and a concrete retest command (`runApartmentAcceptanceCheck('<id>')`); `apartmentAcceptanceChapterGate` maps the suite onto the chapter `tests-pass` check (design D7). Evidenced passed: AM-01 (unique ref/submitted/timestamp, manager sees it), AM-02 (other-resident + spoofed-role denials server-side, denials audited, no expense recorded), AM-03 (overdue/no-show with status unchanged), AM-04 (reopen keeps reason + history), AM-05 (total 28149 = integer detail sum; fractional rejected), AM-07 (fresh-store restore: integrity, counts, workflows), AM-10 (simulated outage: local work intact, blocker surfaced). Honestly reported, never faked green: AM-06 FAILED (expense duplicate refused, but the identical complaint submission still creates a second complaint — complaint duplicate-idempotency belongs to the 3.2 simulation); AM-09 FAILED (illegal transition and invalid attachment size refused, but a disallowed attachment type is currently accepted by the 2.2 service); AM-08 NOT-EVIDENCED (suite-local rerun mechanically re-verifies the amended criterion 28149→28249 with audit retained, but the learner OpenSpec approval gate is a process gate not executable by this offline runtime). QA-13 proven by forced-failure injection (AM-01 shows a true failed result with its retest path and no false pass; the single-check retest then passes) and by a throwing-check path. Tests (8) green; `npm run check` 3085 tests / 3056 pass / 0 fail; typecheck and boundary check clean; lint clean for the new module (the remaining repo lint errors are pre-existing TUI ones).
- [ ] 3.2 Implement the four fault simulations (no-show, duplicate submission, accidental deletion with restore, role-bypass attempt) in disposable fixtures with reset; verify each simulation leaves the live project untouched (QA-17) and duplicates create no duplicate complaint or expense (AM-06)
- [ ] 3.3 Verify external-action gating in the flagship flow: declining GitHub/hosting keeps the local route usable (QA-09) and an approved push touches only the authorised branch with no secrets committed (QA-10)

## 4. Validation and handover

- [ ] 4.1 Run `openspec validate apartment-maintenance-mission --strict` and `openspec validate --all --strict`; verify both pass
- [ ] 4.2 Run `npm run check` and the chapter-8/10 evidence checks on the reference solution; verify green before archive
- [ ] 4.3 Archive `learning-paths` before this change so the composed living spec validates; update PROJECT-STATUS.md and SESSION-HANDOVER.md after integration

## Workflow follow-up

- Implement after `learning-paths` is implemented and the Web UI/TUI owner acceptance gate clears (Phase P sequencing).
- Archive this change only after the lead architect reviews the implementation evidence against these requirements.
