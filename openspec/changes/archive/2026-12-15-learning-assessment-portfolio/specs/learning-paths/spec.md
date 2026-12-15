## ADDED Requirements

### Requirement: Rubric levels are evidence-linked, never numeric

Each assessed competency SHALL be recorded at exactly one rubric level — `not-evidenced`, `developing`, `demonstrated` or `independently-demonstrated` — with the documented criterion it was judged against and links to the evidence records relied on. A level with no linked evidence SHALL be refused. The system SHALL NOT produce numeric scores, certificates or accreditation claims. (DW-022, DW-026; ADR-026)

#### Scenario: Level without evidence is refused

- **WHEN** an assessment tries to record `demonstrated` with no linked evidence record
- **THEN** the record is refused with the missing-evidence reason and no level is stored

#### Scenario: Level shows its evidence

- **WHEN** a learner views a competency at `demonstrated`
- **THEN** the documented criterion and every linked evidence record are shown with the level

### Requirement: Product evidence never proves competency alone

Product checks passing SHALL NOT by itself raise a competency above `developing`. When the AI wrote the implementation and the learner cannot explain or test it, the product evidence SHALL stay recorded as passed while the competency remains `not-evidenced` or `developing` with the evidence gap named. (DW-022, DW-026)

#### Scenario: AI-built product, unexplained learner (QA-14)

- **WHEN** all product checks pass but the learner cannot explain the implementation or its tests
- **THEN** the product evidence shows passed, the competency stays at `developing` or `not-evidenced`, the gap is named, and no certificate is issued

#### Scenario: Failing product check caps the level

- **WHEN** a product check relied on for a competency fails
- **THEN** that competency is not recorded above `not-evidenced` and the failing check is shown as the reason

### Requirement: Explain-back judges understanding in the learner's words

The learner SHALL be asked to explain the problem, the permissions, the chosen architecture and the test evidence in their own words. Deterministic checks SHALL run first; a model MAY comment only when eligible under the spend policy, its comment SHALL be labelled model-generated, and the learner's text SHALL be stored unchanged. (DW-022, DW-026; ADR-026)

#### Scenario: Explain-back recorded without a model

- **WHEN** the learner submits an explanation and no model is eligible
- **THEN** deterministic checks are shown, the explanation is stored verbatim, and no provider call is made

#### Scenario: Model comment is labelled and optional

- **WHEN** an eligible model comments on a submitted explanation
- **THEN** the comment is stored separately, labelled model-generated with its model identity, and the learner's text is unchanged

#### Scenario: Empty explanation cannot pass

- **WHEN** an explanation is submitted empty or only whitespace
- **THEN** it is refused with the reason and no competency level changes

### Requirement: Contribution attribution separates learner, AI and tool work

Every assessed artefact SHALL carry a contribution attribution separating the learner's own work, AI-generated work and tool results, and derived summaries SHALL keep those three apart. AI-generated implementation SHALL never be presented as learner work. (DW-026, DW-023)

#### Scenario: Attribution shown per artefact

- **WHEN** the learner views an assessed artefact with mixed origins
- **THEN** learner-authored, AI-generated and tool-produced parts are listed separately with their sources

#### Scenario: AI work is not claimed as the learner's

- **WHEN** an implementation file was written by an AI worker and the learner made no edit to it
- **THEN** the attribution lists it as AI-generated and the learner's contribution for it is shown as none

### Requirement: Portfolio export is local, selected and redacted

A portfolio export SHALL be local Markdown and JSON containing only the artefacts the learner selected. A review and redaction step SHALL run before any file is written and SHALL block secrets and private source by default; a blocked item SHALL be listed with its reason and excluded; private source MAY be included by an explicit per-item override, but a detected secret SHALL never be exported. (DW-023, DW-022; ADR-035)

#### Scenario: Detected secret cannot be overridden

- **WHEN** the learner tries to override the block on an artefact containing a detected secret
- **THEN** the override is refused and the artefact stays out of the export

#### Scenario: Export writes selected artefacts only

- **WHEN** the learner selects two artefacts and exports
- **THEN** local Markdown and JSON files are written containing those two and no other project files

#### Scenario: Secret fixture blocks the export (QA-16)

- **WHEN** a selected artefact contains a secret or private source and export is requested
- **THEN** the export is blocked by default, the item is listed with the redaction reason, and nothing is written or transferred

#### Scenario: Learner overrides one blocked item

- **WHEN** the learner explicitly overrides one blocked item after review
- **THEN** only that item is included, the override is recorded in the export manifest, and all other blocked items stay excluded

### Requirement: Portfolio never uploads and GitHub stays optional

Exporting SHALL make no network call, upload nothing and share nothing publicly. Declining GitHub connection or public hosting SHALL keep the local portfolio fully usable, and any later push SHALL need a separate explicit approval for the authorised repository and branch. (DW-023, DW-026; ADR-035)

#### Scenario: Export makes no external call

- **WHEN** the learner exports with no network configured
- **THEN** the local files are written, no destination is contacted, and no sharing prompt is forced

#### Scenario: Learner declines GitHub entirely

- **WHEN** the learner declines GitHub connection
- **THEN** the portfolio still exports locally and no GitHub action is offered as required

### Requirement: Sign-off is optional and separate from checks

Instructor or mentor sign-off SHALL be optional, recorded with the signer's identity and date, and shown separately from deterministic check results. A sign-off SHALL NOT override a failing deterministic check or raise a rubric level. (DW-022, DW-026)

#### Scenario: Sign-off shown apart from checks

- **WHEN** a mentor signs off a portfolio whose checks all pass
- **THEN** the sign-off is displayed beside, and labelled apart from, the deterministic check results

#### Scenario: Sign-off cannot override a failure (QA-13)

- **WHEN** a sign-off is recorded while a deterministic check has failed
- **THEN** the failing check still shows failed with its evidence and retest path, and the level is unchanged

### Requirement: Assessment records survive restart and stay local

Assessment records, explanations, attributions and export manifests SHALL be stored locally per learner and project, SHALL survive restart with their evidence links intact, and SHALL never be sent as telemetry. A record whose evidence hash no longer verifies SHALL be flagged, not silently trusted. (DW-026; ADR-035, ADR-026)

#### Scenario: Resume after restart

- **WHEN** DevWeft restarts mid-assessment
- **THEN** the same rubric levels, explanations, attributions and evidence links are restored

#### Scenario: Tampered evidence is flagged

- **WHEN** a linked evidence artefact's content no longer matches its recorded hash
- **THEN** the assessment flags that evidence as unverified and the level relying on it is marked for revision
