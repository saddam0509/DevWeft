## ADDED Requirements

### Requirement: Personal knowledge entries are learner-owned with provenance

Learner notes, decisions, debugging history, reusable commands and project-linked
references SHALL be learner-owned Store records, never in pack directories and never
overwriting pack content. Each entry SHALL carry provenance (origin, instance/primitive
and project links, timestamps, assistance mode) and survive pack removal/reinstall and
relocation, never exported or indexed across projects. (DW-026, DW-022; EDU-18; ADR-017)

#### Scenario: Lesson saved from an actual error (AC-31)

- **WHEN** a learner saves a lesson from a failed check in their project
- **THEN** the entry stores the lesson text linked to that check's evidence, project and
  assistance mode, and the pack body is unchanged

#### Scenario: Knowledge survives pack reinstall

- **WHEN** the pack an entry references is removed and reinstalled at the same version
- **THEN** the entry is preserved and relinked, and no learner row is lost

#### Scenario: Project B never sees project A's entries

- **WHEN** project B is searched and exported while project A holds knowledge entries
- **THEN** no project A entry appears in project B's search results or export files

### Requirement: Knowledge is editable, deletable and retrievable offline

Each knowledge entry SHALL be editable and deletable by the learner, and SHALL be
retrievable through the existing project-scoped `knowledge.search` surface (capability
`knowledge-search`), labelled as data. Retrieval SHALL make no model or network call,
SHALL work offline, and SHALL never return another project's entries. Deleting an entry
SHALL remove it and its index rows without touching referenced evidence. (DW-026,
DW-023; EDU-18; ADR-025)

#### Scenario: Retrieve a saved lesson offline

- **WHEN** networking is disabled and the learner searches for a term from a saved entry
- **THEN** the entry is returned with its provenance, no network or model call is made,
  and no other project's entry appears

#### Scenario: Edit and delete controls

- **WHEN** the learner edits an entry, then deletes it
- **THEN** the edit creates a learner-owned revision keyed to the entry, and the delete
  removes the entry and its index rows while the linked evidence stays intact

#### Scenario: Secret-shaped note is not indexed

- **WHEN** a note contains a detected secret and sync runs
- **THEN** it is excluded from the index exactly as secret files are, with the skip
  counted and no value echoed

#### Scenario: Indexed only for its owning learner and project

- **WHEN** learner A's entry in project A is synced and learner B searches project B
- **THEN** the entry is indexed only under learner A and project A, and learner B's
  search returns no row for it

### Requirement: Knowledge exports as local redacted Markdown

Knowledge export SHALL reuse the `learning-assessment-portfolio` export — 'Portfolio
export is local, selected and redacted' — with no second redaction implementation and the
portfolio manifest format. It SHALL write local Markdown and that manifest for only the
selected entries; a detected secret SHALL never be exported, provenance SHALL be retained,
and no network call or public sharing SHALL occur. (DW-026, DW-023; EDU-18; AC-31;
ADR-035)

#### Scenario: Selected entries only, provenance kept

- **WHEN** the learner selects two entries and exports offline
- **THEN** local Markdown files are written for those two entries with their provenance
  headers, and no other entry or project file is included

#### Scenario: Detected secret blocks its entry

- **WHEN** a selected entry contains a detected secret and export is requested
- **THEN** that entry is listed with the redaction reason and stays out of the export,
  even if the learner tries to override it

### Requirement: Weak topics derive from evidence, never activity counts

A topic SHALL be revision-eligible only when settled evidence says so: a failed attempt,
a `needs-revision` chapter, `needs-reassessment`, or a rubric level below `demonstrated`.
Elapsed time, prompt counts and model judgement SHALL NOT mark a topic weak, and no
numeric retention score SHALL be produced. (DW-026, DW-022; EDU-19; ADR-026)

#### Scenario: Failed attempt marks the topic weak

- **WHEN** a learner's attempt at a Git challenge fails its checks
- **THEN** that topic becomes revision-eligible, naming the failing check as the reason

#### Scenario: Reading alone never marks weakness

- **WHEN** a learner reads content for hours without submitting evidence
- **THEN** no topic becomes revision-eligible from that activity alone

### Requirement: Spaced revision is optional, local and coercion-free

Revision prompts SHALL be off by default, SHALL run only under a learner-set cadence
with per-topic and global pause/postpone/disable controls, and SHALL be delivered only
in-app with no OS notification or background request. A prompt SHALL offer a meaningful
variation of the earlier challenge at comparable difficulty, answered as an ordinary
attempt. No streak, leaderboard, rank or loss-framed message SHALL appear. (DW-026,
DW-021; EDU-19; AC-32; ADR-035)

#### Scenario: Disabled means no prompts (AC-32)

- **WHEN** revision is disabled and DevWeft runs
- **THEN** no prompt is generated, scheduled or delivered, and no background request runs

#### Scenario: Variation cannot replay the old answer

- **WHEN** a prompt offers a new Git/SQL challenge based on an earlier difficulty
- **THEN** the surface changes so the earlier answer does not pass, and answering records
  evidence through the ordinary attempt path

#### Scenario: Postponing changes nothing else

- **WHEN** the learner postpones a prompt
- **THEN** only its schedule moves, progress and evidence are unchanged, and no penalty
  or streak loss is shown

### Requirement: Bangla and English first, glossary keeps original terms

Extending 'Locales map onto stable ids without resetting progress'
(`learning-primitives-and-progress`): content SHALL support `bn`/`en`; further locales
SHALL be overlays, never duplicate base packs. A glossary SHALL pair each localized term
with its original; a term with no entry SHALL show the original, never an invented
translation. Ids/rubric SHALL stay identical across locales. (DW-026, DW-021; EDU-22;
AC-30; ADR-013)

#### Scenario: Same challenge, localized explanation (AC-30)

- **WHEN** the learner switches a challenge from English to Bangla
- **THEN** the same primitive id and rubric apply, localized text shows with labelled
  fallback where untranslated, and no second copy of the base pack is installed

#### Scenario: Original term stays visible

- **WHEN** a Bangla explanation uses a glossary term such as a version-control concept
- **THEN** the original English term is shown alongside, and an unlisted term shows only
  its original form

### Requirement: Low-bandwidth text path stays complete offline

Knowledge, revision, localized text and milestones SHALL be usable with no network and
no account, as text-first content with text alternatives for visual steps. Any optional
asset beyond installed local content SHALL be labelled with its measured size before any
fetch, and declining SHALL leave the text path fully usable. (DW-026, DW-021; EDU-22;
AC-15; ADR-035)

#### Scenario: Offline revision and knowledge flow

- **WHEN** the learner works offline with no eligible model
- **THEN** they can read, search and edit knowledge and answer an authored revision
  variation, with unavailable network actions labelled with their reason

#### Scenario: Heavy asset is labelled before fetch

- **WHEN** a lesson offers an optional diagram asset beyond local content
- **THEN** its measured size is shown before any fetch, and declining keeps the text
  alternative fully usable

### Requirement: Milestones derive from evidence with labelled origins

Milestones and portfolio entries SHALL reuse `learning-assessment-portfolio` definitions
(evidence-linked rubric levels, contribution attribution, local selected redacted
export), adding only origin labels: `simulated`, `assisted` (with assistance level) or
`independent`. Derivation SHALL create no evidence and raise no level; no leaderboard,
rank, streak or certification framing SHALL appear. (DW-026, DW-022; EDU-23; AC-42,
AC-31; ADR-026, ADR-035)

#### Scenario: Milestone names its evidence and origin

- **WHEN** a checkpoint verifies with evidence gathered under `practice-with-hints`
- **THEN** the milestone lists the linked evidence and shows origin `assisted
  (practice-with-hints)`, and no competency level changes from the milestone alone

#### Scenario: Accessibility of retention flows

- **WHEN** a keyboard-only learner saves and retrieves a note, answers a revision
  variation and exports knowledge, under reduced motion
- **THEN** every step is reachable and operable by keyboard with visible focus, visual
  steps have text alternatives, and no state is conveyed by colour alone
