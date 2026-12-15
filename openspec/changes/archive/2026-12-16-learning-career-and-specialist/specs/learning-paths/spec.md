## ADDED Requirements

### Requirement: Virtual company runs a labelled simulated sprint cycle

The virtual company simulation SHALL run roles, tasks, sprints, stand-ups, estimates,
QA, PR-style review, client change and retrospective as seeded persona events over one
playbook, labelling every artefact simulated — never employment or accreditation.
(DW-026, DW-025; EDU-04; AC-25; ADR-013)

#### Scenario: Ticket travels discovery to reviewed delivery (AC-25)

- **WHEN** a learner takes a seeded ticket through discovery, implementation, QA defect
  and PR-style review
- **THEN** each step is recorded as labelled simulated evidence, and the completion
  label states simulated experience, not employment or accreditation

#### Scenario: Simulated label cannot be dropped

- **WHEN** a learner asks the simulation to export a record naming a real employer or
  credential
- **THEN** the export is refused or keeps the simulated label, and no employer claim is
  created

### Requirement: Client changes and defects stay inside the simulation

Simulated client change requests and QA defects SHALL arrive as authored persona events
at safe checkpoints over the learner's own branch, and SHALL never touch a real client,
repository, release or production system. (DW-026, DW-022; EDU-04, EDU-20; AC-25; ADR-022)

#### Scenario: Change request lands as a persona event

- **WHEN** a seeded client persona files a change request mid-sprint
- **THEN** the learner records an estimate and a plan on their own branch, and no real
  upstream, client or release is contacted

#### Scenario: Defect handling produces review evidence

- **WHEN** a seeded QA defect is filed against the learner's ticket
- **THEN** the fix, regression check and review outcome are recorded as simulation
  evidence, and the artefact set stays labelled simulated

### Requirement: Founder path builds an evidence-backed business case

The founder path SHALL treat customer discovery, competition, MVP, business model, cost,
feedback, metrics, privacy and pitch as checkable primitives whose claims carry evidence
or an explicit assumption, distinguishing a local prototype from any real launch.
(DW-026; EDU-20, EDU-04; ADR-026)

#### Scenario: Claim without evidence is labelled an assumption

- **WHEN** a learner records a market or revenue claim with no linked evidence
- **THEN** the claim is stored as an assumption, shown as unverified, and never rendered
  as a market fact

#### Scenario: Local prototype is not a launch

- **WHEN** a founder-path MVP is completed and tested locally
- **THEN** the record distinguishes the local prototype from any real product launch,
  customer or revenue, and no external posting or sale occurs

### Requirement: Specialist tracks are reviewed reference activities

Each approved specialty — IoT, robotics, games, networking, GIS and the remaining
brief §8 list — SHALL have at least one reviewed reference activity built on free
simulators, synthetic data or disclosed optional hardware, with no paid service.
(DW-025, DW-026; EDU-21; ADR-013, ADR-028)

#### Scenario: Specialty activity runs without paid hardware

- **WHEN** a learner opens a networking specialty activity with no special hardware
  installed
- **THEN** a reviewed simulator or synthetic-data activity runs offline, and any optional
  hardware is disclosed separately before use

#### Scenario: Unreviewed specialty content stays unactivated

- **WHEN** a candidate specialty activity lacks its review record
- **THEN** it cannot be activated, the missing review is named, and no simulator runs

### Requirement: Specialist tools follow OA-33 groups, never silently installed

Specialist labs SHALL use OA-33 (owner, 2026-12-14; R-N19): Group A as optional packs
fetched only when a profile needs them behind the licence gate; Group B (QEMU,
containerlab, Mininet, Renode, Godot, OpenTofu) detect-only with "install X to unlock";
Group C sandbox-only; Group D refused. (DW-025, DW-026; EDU-21, EDU-20; ADR-028, ADR-035)

#### Scenario: Missing Group B tool unlocks nothing automatically

- **WHEN** an IoT lab needs Renode and Renode is not installed
- **THEN** the view shows "install Renode to unlock", DevWeft installs nothing, and the
  simulator-based activity stays usable

#### Scenario: Installed Group B tool runs only on learner action

- **WHEN** Renode is detected installed and the learner starts the lab
- **THEN** the tool runs under the settled sandbox floor on explicit learner action, and
  a clean Essential install with no such profile fetches nothing

### Requirement: Career rehearsal uses the learner's own project evidence

Career and interview preparation SHALL draw question banks, take-home exercises, code
review and debugging drills, viva prompts and role-based feedback from the learner's own
recorded project evidence. (DW-026, DW-022; EDU-26; ADR-026, ADR-021)

#### Scenario: Drill is built from recorded evidence

- **WHEN** a learner starts a viva drill for a completed project
- **THEN** prompts cite that project's recorded artefacts and decisions, and answers are
  checked against the evidence, not a generic script alone

#### Scenario: No evidence, no rehearsal claim

- **WHEN** a learner with no recorded evidence requests a project viva
- **THEN** the drill states that no project evidence exists, and no performance claim is
  recorded

### Requirement: Career output never fabricates credentials or guarantees

Career surfaces SHALL NOT fabricate employers, credentials, accreditation or employment
outcomes, and SHALL NOT guarantee interviews, hiring or income. Feedback SHALL be
evidence-linked and labelled by assistance level. (DW-026, DW-023; EDU-26, EDU-04;
ADR-026, ADR-035)

#### Scenario: Unavailable model falls back labelled

- **WHEN** a learner requests feedback and no model passes models.eligible() under the free-only policy (only free-eligible models are ever used)
- **THEN** deterministic checks and scripted prompts are shown labelled scripted, the
  learner text is stored unchanged, and no provider call is made

#### Scenario: Fabricated credential request is refused

- **WHEN** a learner asks for a CV or summary naming an employer or credential the
  evidence does not show
- **THEN** the unbacked claim is refused or removed, and only evidence-backed,
  assistance-labelled experience is exported

### Requirement: Career paths compose over shared packs without deleting progress

Career and subject paths SHALL be reference graphs over shared packs and skills, letting
a learner switch goals or take one unfamiliar topic without enrolling, and SHALL reuse
one shared pack version across paths. Goal change SHALL NOT delete progress. (DW-026,
DW-025; EDU-21, EDU-26; AC-21; ADR-013)

#### Scenario: Two paths share one pack version (AC-21)

- **WHEN** a learner opens two career paths requiring the same exact compatible pack
- **THEN** one immutable shared version serves both, and switching path keeps all prior
  progress and evidence intact

#### Scenario: Single topic without enrolment

- **WHEN** a learner opens one unfamiliar topic outside any career path
- **THEN** only that topic's shared pack is used, no path enrolment is created, and
  existing progress is unchanged
