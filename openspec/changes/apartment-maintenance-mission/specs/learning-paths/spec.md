## ADDED Requirements

### Requirement: Flagship roles are enforced on the server

The flagship app SHALL enforce resident, manager and committee permissions on the server and in storage policy for every complaint, attachment and expense; hiding UI controls SHALL NOT be the only control. The technician SHALL be recorded by the manager in the MVP, with no technician account required. (DW-026, DW-022)

#### Scenario: Other resident is denied (AM-02)

- **WHEN** an authenticated resident requests another resident's complaint or attachment
- **THEN** the server denies it and the attachment is not served, even if the URL is guessed

#### Scenario: Resident cannot approve expenses

- **WHEN** a resident calls the manager expense endpoint directly
- **THEN** the request is denied and no expense is recorded

#### Scenario: Manager records the technician

- **WHEN** the manager assigns a repair
- **THEN** the assignment records the technician and schedule without a technician login

### Requirement: Complaint lifecycle has explicit transitions

The flagship app SHALL use `submitted → acknowledged → assigned → in-progress → resolved → closed`, allow `cancelled` and `reopened` only as explicit transitions, and refuse any other transition with an understandable error and no data change. (DW-026, DW-022)

#### Scenario: Valid submission is recorded (AM-01)

- **WHEN** an authenticated resident submits a valid complaint
- **THEN** it gets a unique reference, status `submitted` and a timestamp, and the building's manager sees it in their list

#### Scenario: Happy-path lifecycle

- **WHEN** a complaint moves through each main state in order
- **THEN** each step succeeds and the current status is shown at every step

#### Scenario: Illegal transition is refused (AM-09)

- **WHEN** a caller attempts `submitted → closed` directly
- **THEN** the transition is refused, feedback explains the allowed next states, and the complaint is unchanged

#### Scenario: Reopening keeps its reason (AM-04)

- **WHEN** work is resolved incomplete and the resident requests reopening with a reason
- **THEN** the complaint returns to an open state with the reason recorded and prior history retained

### Requirement: Deadlines stay separate from status

Follow-up deadlines and overdue/no-show flags SHALL be stored apart from complaint status, so a passed deadline never rewrites the lifecycle state. The synthetic clock SHALL drive overdue and no-show surfacing deterministically. (DW-026, DW-022)

#### Scenario: Deadline passes without attendance (AM-03)

- **WHEN** the manager assigns a repair with a due date and the synthetic clock passes it with no visit recorded
- **THEN** the complaint is surfaced as overdue/no-show for follow-up and its lifecycle status is unchanged

#### Scenario: Follow-up is recorded

- **WHEN** the manager records a follow-up after a missed visit
- **THEN** the follow-up is stored with its date and the complaint stays in its lifecycle state

### Requirement: Every change leaves an audit record

The flagship app SHALL record an append-only audit entry for every status change, assignment, expense and access decision denied, holding actor, role, previous and new values and timestamp. Audit history SHALL be visible to authorised committee review. (DW-026, DW-022)

#### Scenario: Audit trail for a reopen

- **WHEN** a complaint is reopened after incomplete work
- **THEN** the audit history shows who reopened it, the reason, and the earlier transitions

#### Scenario: Denied access is audited (AM-02)

- **WHEN** a resident is denied another resident's attachment
- **THEN** a denied-access audit entry is recorded without exposing the attachment

### Requirement: Money is stored as integer minor units

Every expense SHALL be stored as integer minor units with an explicit currency; floating-point amounts SHALL be rejected, and totals SHALL be computed only by integer addition of minor units. (DW-026, DW-023)

#### Scenario: Expense totals agree (AM-05)

- **WHEN** the manager records expenses in minor units and the committee views the month summary
- **THEN** the summary total equals the integer sum of the authorised detail rows

#### Scenario: Floating amount rejected

- **WHEN** an expense is submitted with a fractional subunit value
- **THEN** it is rejected and no partial expense is stored

### Requirement: Synthetic fixtures tell the flagship story

The flagship pack SHALL ship the brief §4.1 events as fictional fixtures — 4B water-pump report, 7A lift fault, technician no-show, unfinished-work report and committee cost-report request — with fictional names only and no real resident data. (DW-026)

#### Scenario: Discovery shows the fixture story

- **WHEN** the learner opens the discovery chapter
- **THEN** the five fixture events appear in order with fictional names and no external message is read

#### Scenario: Fixtures load offline

- **WHEN** the pack is loaded with no network
- **THEN** every fixture event is available and labelled synthetic

### Requirement: Reference path is local-first with tested restore

The reference solution SHALL be a local-first PWA backed by a local server with SQLite and server-side role checks. Google Drive SHALL be an optional backup destination only and Google Sheets an optional committee-report export only; neither SHALL be the live database. Any hosted path SHALL be optional, documented and approval-gated. (DW-026, DW-023; ADR-035)

#### Scenario: Local route completes without accounts

- **WHEN** the learner runs the reference solution locally with fixtures
- **THEN** complaint, assignment, expense and reporting flows work with no cloud account

#### Scenario: Drive is never the live store

- **WHEN** a backup copy is placed on the optional Drive destination
- **THEN** the running app still reads and writes only its local SQLite store

#### Scenario: Sheets is export only

- **WHEN** the committee exports the month summary to the optional Sheets destination
- **THEN** the export is a one-way report copy and app data and permissions do not depend on it

### Requirement: Backup and restore are proven, not copied

The flagship app SHALL produce an encrypted export with a checksum, and restore SHALL be proven by restoring into a fresh isolated environment and passing integrity, record-count and key-workflow checks without exposing secrets. A copied file alone SHALL NOT count as a backup. (DW-026, DW-023)

#### Scenario: Restore into a fresh environment (AM-07)

- **WHEN** an encrypted, checksummed export is restored into a fresh isolated store
- **THEN** integrity and record counts match and the key complaint and expense workflows pass

#### Scenario: Corrupt export is refused

- **WHEN** a restore is attempted from an export whose checksum fails
- **THEN** the restore is refused, the live store is untouched, and the reason is shown

### Requirement: Acceptance suite AM-01..AM-10 runs deterministically

Every AM-01..AM-10 scenario SHALL run as a deterministic check against fixtures and a synthetic clock with no network and no paid model call, and each SHALL appear as a scenario of a requirement in this delta. (DW-026, DW-022; ADR-028)

#### Scenario: Suite runs offline

- **WHEN** the acceptance suite is run with the network disabled
- **THEN** all ten scenarios execute against fixtures and each result is reported

#### Scenario: Failed check stays failed (QA-13)

- **WHEN** an acceptance scenario fails
- **THEN** the actual result and evidence are shown with an explanation and a retest path, and no false pass is recorded

### Requirement: Fault simulations run only in disposable fixtures

The no-show, duplicate-submission, accidental-deletion-with-restore and role-bypass simulations SHALL run only against approved disposable fixtures with a safe reset, and SHALL never mutate the learner's live project or evidence. (DW-026, DW-022)

#### Scenario: Role-bypass simulation is contained (QA-17)

- **WHEN** the role-bypass simulation runs
- **THEN** the bypass is attempted only inside the disposable fixture, is denied, and reset restores the fixture

#### Scenario: Deletion simulation restores

- **WHEN** the accidental-deletion simulation deletes a fixture record and then restores
- **THEN** the record is recovered from the fixture backup and the live project is untouched

#### Scenario: Duplicate submission is safe (AM-06)

- **WHEN** the same complaint is submitted twice under the duplicate simulation
- **THEN** no duplicate complaint or expense is created and the retry outcome is shown clearly

### Requirement: Optional external actions stay approval-gated

Declining GitHub connection or public hosting SHALL keep the local route fully usable with no external mutation, and an approved push SHALL touch only the authorised repository and branch with no credentials or private data committed. (DW-026, DW-023; ADR-021)

#### Scenario: Learner declines external services (QA-09)

- **WHEN** the learner declines GitHub and hosting
- **THEN** local git, local run and tests still pass and no external call is made

#### Scenario: Approved push stays in scope (QA-10)

- **WHEN** the learner approves a scoped push
- **THEN** only the authorised branch is updated and a secret scan finds nothing committed

### Requirement: Changed criteria re-verify their evidence

When the learner changes an acceptance criterion through an approved spec change, the related test and evidence SHALL be updated and re-verified, and unrelated history SHALL be retained. (DW-026, DW-022; ADR-036)

#### Scenario: Criterion change re-verifies (AM-08)

- **WHEN** the learner amends a criterion via an approved spec change
- **THEN** the linked test and evidence are re-run and pass, and earlier unrelated evidence remains

### Requirement: Safety notice and MVP exclusions are explicit

The flagship app SHALL direct urgent hazards to the building's emergency procedure rather than the app, and SHALL exclude WhatsApp ingestion and payment processing from the MVP. Invalid uploads and invalid transitions SHALL be rejected safely with understandable feedback. (DW-026, DW-022)

#### Scenario: Urgent hazard notice

- **WHEN** the learner opens complaint submission
- **THEN** a notice directs urgent hazards to the building emergency procedure, not the app

#### Scenario: Invalid upload rejected (AM-09)

- **WHEN** an attachment with a disallowed type or size is uploaded
- **THEN** it is rejected with understandable feedback and no data is corrupted

#### Scenario: Service outage leaves local work intact (AM-10)

- **WHEN** an optional hosted service becomes unavailable during a run
- **THEN** the local project and evidence remain intact and the blocker and safe alternatives are shown
