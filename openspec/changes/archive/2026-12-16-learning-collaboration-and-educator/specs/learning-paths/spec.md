## ADDED Requirements

### Requirement: Contribution runs on a local simulated upstream, never a real one

The contribution pathway SHALL run against a local simulated upstream — a local Git
remote with fixture issues and draft reviews — needing no network, account or
credential. DevWeft SHALL NOT fork, post, comment or open pull requests on any real
upstream; real actions are explicit learner steps outside DevWeft with no DevWeft
call. (DW-026, DW-023; EDU-14; ADR-035)

#### Scenario: Simulated contribution completes offline (EDU-14)

- **WHEN** a learner implements a fixture issue on the simulated upstream, tests it and
  handles draft review feedback
- **THEN** the pathway verifies on that local evidence, labels itself simulated, and no
  network call, account or credential is used

#### Scenario: Real upstream stays outside DevWeft (AC-36 base)

- **WHEN** a learner asks DevWeft to open a real pull request on the upstream
- **THEN** DevWeft refuses the posting and names the explicit outside-DevWeft steps,
  holding no posting credential

### Requirement: Licence and contribution rules gate the pathway before branching

Before any branch, the pathway SHALL record the upstream licence, contribution rules
and maintainer AI policy, and SHALL refuse with the reason when the licence is absent
or unknown, the rules are unread, or the policy forbids the planned AI-assisted
contribution. Maintainer policy SHALL win over learner preference. (DW-026, DW-022;
EDU-14; ADR-028)

#### Scenario: Unknown licence refuses before branching

- **WHEN** a fixture upstream declares no licence
- **THEN** no branch is created, the missing licence is named, and the pathway stays
  refused until a known licence is recorded

#### Scenario: AI-forbidden policy is honoured

- **WHEN** the recorded policy forbids AI-assisted contributions and the plan uses AI
- **THEN** the pathway refuses that plan with the policy named, instead of flooding a
  generated pull request

### Requirement: Team projects share local Git and OpenSpec with scoped rotating roles

Team projects and hackathons SHALL share one local Git repository and shared
OpenSpec change on one machine or a LAN file remote, under local profile labels with
no account, server or network call by default. Only the owning profile SHALL write
its scoped tasks, a different profile SHALL record review before merge, and rotation
SHALL be an explicit recorded handover. (DW-026, DW-022; EDU-15; AC-36; ADR-017, ADR-026)

#### Scenario: Two profiles, scoped tasks, recorded review (AC-36)

- **WHEN** two learner profiles work the shared repository on distinct scoped tasks
- **THEN** each writes only its scope, the other profile's review is recorded before
  merge, and no hosted service or account is required

#### Scenario: Unreviewed merge and cross-scope write are refused

- **WHEN** a profile merges its own unreviewed change, or writes outside its scope
- **THEN** the write or merge is refused naming the missing review or the owning scope,
  and the shared history is unchanged

#### Scenario: Rotation is an explicit handover

- **WHEN** the owner role rotates mid-project
- **THEN** the handover is recorded with the new owner named, and later scoped writes
  follow the new ownership

### Requirement: Educator workspace authors data-only curricula on existing packs

The educator workspace SHALL compose curricula, starter-repo templates and rubrics by
referencing existing packs, producing data-only packs under the settled manifest and
trust rules. Authoring SHALL execute no pack code, grant no permissions and need no
network or publication; referenced lab runtimes SHALL follow OA-33 groups A–D.
(DW-026, DW-025; EDU-16; ADR-013, ADR-028)

#### Scenario: Curriculum references packs, publishes nothing

- **WHEN** an educator composes a curriculum referencing two existing packs and a
  rubric
- **THEN** a valid data-only curriculum pack is produced locally, no pack code runs,
  and nothing is posted or published

#### Scenario: Executable authoring content is refused

- **WHEN** an authored pack carries executable content or declares a Group D hosted
  runtime
- **THEN** admission refuses it naming the field, and no instance starts

### Requirement: Hidden tests are host-reviewed and never shown to learners

Educator hidden tests SHALL be host-reviewed validators kept outside learner-visible
pack content: never rendered, copied into the learner workspace or sent to a model.
Learners SHALL see only pass/fail with a generic reason, and local hidden tests SHALL
be labelled not tamper-proof. (DW-026, DW-023; EDU-16; ADR-022, ADR-026)

#### Scenario: Hidden test result without disclosure

- **WHEN** a learner submits work checked by a hidden test
- **THEN** only pass/fail and a generic reason are shown, the test body appears nowhere
  in the learner workspace or model context, and the not-tamper-proof label is shown

#### Scenario: Pack-shipped hidden test is refused

- **WHEN** a candidate pack ships a test body labelled hidden inside learner content
- **THEN** admission refuses it naming the field, and no learner instance starts

### Requirement: Cohort evidence is local, selected and consent-gated

Educator cohort evidence SHALL reuse the settled local selected redacted export,
covering only artefacts each learner explicitly selected and consented to. Denial
SHALL export nothing for that learner, no cohort data SHALL leave the machine, and
consent records SHALL survive restart with their scope intact. (DW-026, DW-023;
EDU-16; AC-37; ADR-035)

#### Scenario: Denied consent exports nothing (AC-37)

- **WHEN** an educator requests cohort evidence and a learner denies consent
- **THEN** that learner contributes nothing, the denial is recorded with its scope, and
  no file for that learner is written or sent

#### Scenario: Consented export stays local and redacted

- **WHEN** a learner consents to two artefacts and the educator exports offline
- **THEN** only those two redacted artefacts are exported locally, and no network call
  or public sharing occurs

### Requirement: Assistance defaults and viva reuse settled assessment rules

Educator assistance defaults SHALL be recorded activity policies over the settled
assistance levels, never changing permissions, sandbox or eligibility. Viva support
SHALL reuse explain-back and rubric levels unchanged; any model step SHALL be
eligible-only and labelled, with a scripted fallback and no paid call. (DW-026,
DW-021; EDU-16; AC-29 base; ADR-021)

#### Scenario: Assignment default does not widen fences

- **WHEN** an educator sets an assignment default of `practice-with-hints`
- **THEN** attempts record that level, and sandbox, spend and permission settings are
  unchanged unless separately granted

#### Scenario: Viva without an eligible model

- **WHEN** a learner prepares a viva explanation and no model is eligible
- **THEN** deterministic checks and scripted prompts are shown labelled scripted, the
  learner text is stored unchanged, and no provider call is made
