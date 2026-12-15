## ADDED Requirements

### Requirement: Debug Lab proves failure before and pass after the fix

A Debug Lab SHALL seed a defect in a disposable snapshot and SHALL verify only on evidence
order: logs examined, failure reproduced, root cause isolated, fix applied in the copy, and a
regression test recorded `failed` on the seeded code and `passed` after the fix. A test first
run only after the fix SHALL NOT complete the lab. (DW-026, DW-022; EDU-05; AC-24; ADR-026)

#### Scenario: Duplicate-submit defect fixed and regressed (AC-24)

- **WHEN** the seeded duplicate-submit bug is reproduced, isolated, fixed in the lab copy and
  its regression test is recorded failed-before and passed-after
- **THEN** the lab verifies, both runs are in the evidence, and the real project is untouched

#### Scenario: Fix without a prior failing run does not complete

- **WHEN** a learner fixes the seeded defect but the regression test was never run against the
  seeded code
- **THEN** the lab stays unverified, naming the missing failure evidence

#### Scenario: Challenge level withholds the root cause

- **WHEN** a learner at assistance level `challenge` asks for the root cause before recording
  an attempt
- **THEN** no reveal is given, the attempt-first rule is shown, and no sandbox or spend setting
  changes

### Requirement: Architecture Lab records assumptions and labels every figure

A System Architecture Lab SHALL require recorded workload assumptions before comparison,
SHALL record each variant's edits, constraints and an ADR-style decision, and SHALL refuse as
evidence any capacity, cost or latency figure that is neither locally measured nor labelled
simulated with its assumptions. (DW-026, DW-025; EDU-07; AC-27; ADR-026)

#### Scenario: Variant compared under stated workload (AC-27)

- **WHEN** a learner adds a cache variant under recorded workload assumptions and records the
  tradeoff decision
- **THEN** the variant, assumptions and decision are stored, and each figure shows `measured`
  or `simulated` with its basis

#### Scenario: Unlabelled capacity claim is refused

- **WHEN** a learner records "handles 10k users" with no local measurement and no simulated
  label
- **THEN** the figure is refused as evidence, naming the missing basis

### Requirement: Failure Academy injects only labelled, reversible faults

Failure Academy SHALL inject faults only as seeded lab-local `event`s from the host-reviewed
family catalogue — restore, secret-leak, provider-outage, bad-release, merge-conflict,
storage-limit — into the disposable instance at a safe checkpoint, each labelled simulated and
recoverable by verified recovery or reset. A pack SHALL NOT define fault code or name a target
outside the lab. (DW-026, DW-023; EDU-08; AC-26; ADR-022, ADR-033)

#### Scenario: Synthetic restore leaves real data untouched (AC-26)

- **WHEN** the synthetic database rows are corrupted and the learner restores from the authored
  backup fixture and the restore verifies against the snapshot hash
- **THEN** the lab completes on verification evidence, the fault event is labelled simulated,
  no real project file changed, and the real backup subsystem was never used

#### Scenario: Unknown fault family is refused

- **WHEN** a pack references fault family `wipe-disk` that the host catalogue does not define
- **THEN** the lab is refused at load naming the family, and no instance starts

#### Scenario: Simulated outage touches no real routing or quota

- **WHEN** the provider-outage fault pauses AI steps in the lab
- **THEN** the outage is lab-local simulated state only: real routing, `models.eligible()`,
  quota counters and provider config are unchanged, and deterministic work continues inside
  the lab

#### Scenario: Simulated outage contacts no provider

- **WHEN** the provider-outage fault pauses AI steps in the lab
- **THEN** the outage shows as simulated, deterministic work continues, and no configured
  provider is contacted or throttled

### Requirement: Secret leaks stay synthetic; recovery is verified, never claimed

A `secret-leak` fault SHALL plant only a host-generated fake secret — in one reserved fake
format with no real vendor prefix, never shipped by a pack — whose pattern this spec adds to
`SECRET_PATTERNS` for the vault leak guard and shared redactor. Completion SHALL require
redaction, synthetic rotation records and verification evidence; no real secret SHALL be
planted, required, echoed or sent anywhere. (DW-026, DW-023; EDU-08; AC-26; ADR-033, ADR-041)

#### Scenario: Leak redacted and rotated on evidence

- **WHEN** the learner finds the host-generated fake secret in lab logs, redacts it and records
  rotation of the synthetic credential
- **THEN** the redacted output and rotation record are the evidence, and no value is echoed

#### Scenario: The guard fires on the fake in the lab

- **WHEN** the lab's diff or log output is scanned with the new pattern in `SECRET_PATTERNS`
- **THEN** the vault leak guard flags the fake-format hit by file and line only, and the
  shared redactor redacts it as that kind

#### Scenario: The fake never reaches exports or shared evidence

- **WHEN** a learner exports a portfolio or shares lab evidence after the leak
- **THEN** the fake value is absent — exports and shared evidence carry redacted output only,
  and the raw fake appears nowhere outside the lab workspace

#### Scenario: A real-format secret in a pack is still refused

- **WHEN** a candidate lab pack contains a real-format secret
- **THEN** admission refuses the whole pack naming file, line and true pattern kind, exactly
  as pack-trust requires; pack-shipped secret-shaped fixtures are never admitted

#### Scenario: Claimed recovery without verification does not complete

- **WHEN** a learner claims the bad release was rolled back but the rollback verification runs
  and fails
- **THEN** the lab stays incomplete, naming the failing verification, and the pinned snapshot
  is offered for reset

### Requirement: Labs run disposable, fenced, and resettable

Every lab SHALL run in a disposable sandboxed instance at or above the pack-trust floor —
runners at L1, validators at L2 sealed, refused below the required level, never downgraded,
no override — and reset SHALL restore only the lab snapshot. The fence SHALL exclude the
vault, real backups, real projects, and ungranted host network; instances SHALL write no
Store rows outside the lab scope. (DW-026, DW-025, DW-023; EDU-05, EDU-08; AC-19, AC-26;
ADR-022, ADR-023)

#### Scenario: Risky lab refused below its floor

- **WHEN** a networked debug variant requires L1 and only reduced isolation is offered
- **THEN** the lab is blocked naming the required level, no process starts, and data reading
  still works

#### Scenario: Reset touches only the lab copy

- **WHEN** the learner resets a faulted lab mid-recovery
- **THEN** the seeded snapshot is restored, lab attempt rows clear, and the real project,
  other instances and shared evidence are unchanged

#### Scenario: Fault target outside the workspace is refused

- **WHEN** a fault spec names a real project path or a credential-store path
- **THEN** admission refuses it naming the target, and nothing is injected

#### Scenario: Windows L0-only host refuses risky labs honestly

- **WHEN** native Windows offers only L0 and a risky lab (secret-leak, networked debug
  variant, or Juice Shop) would start
- **THEN** it is refused unconditionally naming the missing level and the reduced-isolation
  limit, no process starts, and data reading and topology editing still work

### Requirement: Lab outcomes stay instance evidence, honestly labelled

Lab progress SHALL be computed only from recorded lab evidence — regression runs, topology
decision records, fault and recovery verification records — and SHALL be shown in assessment as
simulated or seeded evidence under the existing rubric rules, never as a real incident,
deployment or capacity result. (DW-026, DW-021, DW-022; EDU-05, EDU-07, EDU-08; ADR-026)

#### Scenario: Seeded evidence is labelled in assessment

- **WHEN** a verified debug lab is shown in the assessment view
- **THEN** its evidence is listed as seeded/simulated with the fix and regression runs, and no
  real-incident or deployment claim is made

#### Scenario: Viewing a lab advances nothing

- **WHEN** a learner reads every lab instruction without submitting evidence
- **THEN** lab progress is unchanged and the missing evidence is named

### Requirement: Third-party runtimes follow OA-33 groups, never silently fetched

Labs SHALL use a third-party runtime only per OA-33 (owner, 2026-12-14): Group A (Pyodide,
Blockly, JupyterLite) as optional packs fetched only when a profile needs them, each
licence-gated (R-N19); Group B detect-only, never installed or bundled; Group C (Juice Shop)
sandbox-only and local; Group D (Sandpack hosted, Killercoda, Wokwi) refused.
(DW-025, DW-026; ADR-028)

#### Scenario: Group A fetched only on profile need, after the licence gate

- **WHEN** a profile selects a JupyterLite lab and the R-N19 licence gate passes for that
  candidate
- **THEN** the optional pack is fetched for that profile only, and a clean Essential install
  with no such profile fetches nothing

#### Scenario: Group B is detect-only: install X to unlock

- **WHEN** a lab needs containerlab and containerlab is not installed
- **THEN** the view shows "install containerlab to unlock", DevWeft installs nothing, and
  the rest of the lab stays usable

#### Scenario: Group C runs sandbox-only and local

- **WHEN** a Juice Shop security lab starts
- **THEN** it runs locally inside the sandbox floor at its required level, and blocked
  below that level with the level named

#### Scenario: Group D hosted service is refused, nothing sent

- **WHEN** a lab references Sandpack's hosted bundler, Killercoda or Wokwi
- **THEN** it is refused by name, and no learner code or data is sent to any third party
