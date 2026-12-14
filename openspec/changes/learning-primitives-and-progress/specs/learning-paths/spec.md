## ADDED Requirements

### Requirement: Packs compose from shared learning primitives

Every learning pack SHALL compose from primitives with stable ids independent of
filename and locale: story, content block, question, challenge, lab, checkpoint,
artefact/validator/action references, event, persona, hint set, rubric reference,
dependency, playground, reflection and translation. Unknown kinds, unknown or cyclic
references, executable bodies and escaping paths SHALL be refused with the field
path, nothing partially loaded. (DW-026, DW-025; ECO-03; ADR-013, ADR-028)

#### Scenario: Mission, course and lab share one vocabulary

- **WHEN** a mission pack, a course pack and a lab pack using story, question, validator
  references and checkpoints are loaded
- **THEN** all validate through the same primitive loader, and each primitive keeps its
  stable id across packs and locales

#### Scenario: Unknown primitive reference is refused

- **WHEN** a challenge requires primitive id `git-basics.extra` that the pack does not
  define
- **THEN** loading is refused at that field path, no instance starts, and no file is
  written outside the pack

#### Scenario: Prediction is recorded before the fixture runs (AC-22)

- **WHEN** a prediction question is presented
- **THEN** the learner's predicted answer is recorded before the referenced validator
  fixture executes, and both appear in the attempt evidence

### Requirement: Only host-reviewed validators and actions execute

A pack SHALL NOT execute code. Runnable behaviour SHALL be limited to validator and
action *references* resolved by the host to registered checks or host-reviewed
operations under the existing sandbox and approval fences, and a lab SHALL be refused
the sandbox level its specification requires when that level is unavailable. (DW-026,
DW-023; ECO-09; ADR-021, ADR-022)

#### Scenario: Arbitrary script in a playground is refused

- **WHEN** a playground primitive carries executable JavaScript instead of an allowlisted
  host component reference
- **THEN** the pack is refused at that field, and the playground shows its accessible
  text alternative or is unavailable with the reason

#### Scenario: Risky lab is not run on reduced isolation

- **WHEN** a lab specification requires networked, intentionally vulnerable execution
  and only reduced isolation is available
- **THEN** the lab is blocked with the required level named, no process starts, and the
  deterministic alternative, if authored, stays available

### Requirement: A learning instance pins its pack and survives lifecycle events

A learning instance SHALL pin pack id, version, digest, dependency lock, locale, goals,
assistance mode, project and branch references, rubric version and a recovery checkpoint.
It SHALL survive controller restart, app update, pack remove-and-reinstall, provider
quota exhaustion and project relocation, restoring the same next eligible activity.
(DW-026, DW-022, DW-023; ECO-05, ECO-11; ADR-017)

#### Scenario: Resume after restart and relocation

- **WHEN** DevWeft restarts and the project folder has moved since the instance started
- **THEN** the instance restores at the same primitive with its evidence links intact,
  and the relocated project path is reported, not silently guessed

#### Scenario: Pack reinstall keeps progress (AC-13)

- **WHEN** the pinned pack is removed and reinstalled at the same version and digest
- **THEN** notes, attempts, progress and evidence are preserved and relinked, and no
  learner row is lost

#### Scenario: New version does not mutate a pinned instance (AC-11)

- **WHEN** a newer pack version is published while an instance is active
- **THEN** the instance stays pinned to its version and rubric until an explicit
  migration with preview is accepted, and a new instance may use the new version

### Requirement: Instance lifecycle derives from primitive evidence

Instance state SHALL be `not-started`, `active`, `awaiting-evidence`,
`checkpoint-complete`, `complete`, `paused`, `blocked`, `failed-attempt`,
`needs-reassessment` or `archived`, derived from primitive evidence. Chapter states
(`verified`, `needs-revision`, …) are unchanged and feed it: undermined chapters
yield `needs-reassessment`, verified checkpoints yield `checkpoint-complete`.
Completion stays distinct from competency and deployed outcome. (DW-026, DW-022;
ADR-017)

#### Scenario: Checkpoint completes on evidence

- **WHEN** every primitive a checkpoint requires is verified on the learner's artefacts
- **THEN** the instance becomes `checkpoint-complete` and names the next eligible
  activity

#### Scenario: Undermined completion needs reassessment

- **WHEN** evidence behind a completed checkpoint is revised or stops verifying
- **THEN** the instance becomes `needs-reassessment` with the affected primitives named,
  and completion is not shown until they pass again

#### Scenario: Failed attempt keeps the path open

- **WHEN** a required check fails on submission
- **THEN** the instance records `failed-attempt` with the checker's reason, prior
  evidence stays intact, and the learner can retry or reset the isolated exercise

### Requirement: Progress is computed from evidence, never activity counts

Progress SHALL be computed only from defined required evidence and milestone outcomes.
Elapsed time, prompt or message counts and model judgement SHALL NOT advance progress.
Learner notes, attempts, hint events and evidence references SHALL be stored
learner-owned in the existing Store, never inside removable pack directories, and
learner edits SHALL be drafts or forks that never overwrite pack content. (DW-026,
DW-021; ECO-05; ADR-017, ADR-026)

#### Scenario: Watching content does not advance progress

- **WHEN** a learner reads every content block of a challenge without submitting its
  required evidence
- **THEN** progress for that challenge is unchanged and the missing evidence is named

#### Scenario: Editing a lesson creates a learner draft

- **WHEN** the learner edits pack text in their notes
- **THEN** a learner-owned draft keyed by the primitive id is stored, the pack body is
  unchanged, and progress references the original evidence hashes

#### Scenario: Reset removes only learner state

- **WHEN** the learner resets an isolated exercise or the whole instance
- **THEN** only learner-owned rows for that scope are removed, project files and shared
  evidence for other instances are untouched

### Requirement: Assistance levels govern guidance, never permissions

Each instance SHALL record one assistance level — `full-guidance`, `practice-with-hints`,
`challenge`, `independent`, `professional-collaboration` — per attempt. The
walkthrough-on-request behaviour SHALL apply at `full-guidance` and
`practice-with-hints` and be withheld at `challenge` until an attempt is recorded. A
level SHALL change only guidance, never sandbox, spend, permissions or eligibility,
and switching SHALL preserve progress. (DW-026, DW-021; ADR-021, ADR-022, ADR-041)

#### Scenario: Switching level keeps progress and fences

- **WHEN** a learner with verified primitives switches from `practice-with-hints` to
  `challenge`
- **THEN** verified progress stays, walkthrough jumps are withheld until an attempt is
  recorded, and no permission or cost setting changes

#### Scenario: Level is recorded per attempt

- **WHEN** an attempt is submitted under `full-guidance` after earlier attempts under
  `practice-with-hints`
- **THEN** the attempt history shows each attempt's level and hint depth, and the
  assessment view displays them unchanged

### Requirement: Independent mode disables in-app generative assistance honestly

At assistance level `independent`, DevWeft SHALL make no model call for the instance —
no mentor inference, explanations or persona generation — while deterministic checks,
scripted content and non-model aids continue to run. The mode SHALL be labelled as
in-app restrictions only, and SHALL NOT claim external AI use is prevented or detected.
(DW-026, DW-021, DW-023; ADR-021, ADR-035)

#### Scenario: Independent attempt makes no provider call (AC-29)

- **WHEN** the learner requests a mentor hint during an independent attempt and a model
  is eligible
- **THEN** no provider call is made, the refusal states the in-app restriction, and the
  attempt's recorded assistance history shows `independent` with no model use

#### Scenario: Deterministic path still completes

- **WHEN** an independent learner submits evidence passing the authored checks with no
  network and no model
- **THEN** the primitive verifies normally and the report shows assistance
  `independent`, without any integrity or exam claim

### Requirement: Mentor and personas advise; only the controller acts

Mentor and persona output SHALL be labelled (AI suggestion, verified fact, learner
input, tool result, or scripted persona) and advisory only. Inference SHALL run only on
eligible models; with none eligible, scripted or deterministic alternatives SHALL be
shown labelled as such. A persona SHALL be authored dialogue or shared mentor inference,
never a persistent agent, and mentor output SHALL never silently change learner code.
(DW-026, DW-021; ADR-021)

#### Scenario: Quota exhaustion pauses only the AI step (AC-20)

- **WHEN** an eligible model exhausts quota mid-instance
- **THEN** the instance checkpoint is preserved, deterministic primitives continue, the
  blocked AI step shows its unavailable reason, and no paid fallback is attempted

#### Scenario: Scripted persona without a model

- **WHEN** the learner interviews a persona and no model is eligible
- **THEN** authored scripted answers are shown labelled scripted, no provider call is
  made, and progress requiring only the reading still advances on its evidence

### Requirement: Locales map onto stable ids without resetting progress

A translation SHALL map stable primitive ids to localized bodies with explicit fallback
to the base locale per primitive. Switching locale SHALL NOT change ids, rubric version
or progress, duplicate the base pack, or hide which primitives lack a translation.
(DW-026; AC-30; ADR-013)

#### Scenario: Locale switch keeps identity and progress (AC-30)

- **WHEN** a learner mid-instance switches from English to Bangla where one question is
  untranslated
- **THEN** the same instance, ids and verified progress continue, the untranslated
  question shows the English fallback labelled as fallback, and no second copy of the
  base pack is installed

#### Scenario: Deterministic offline activity survives registry loss (AC-15)

- **WHEN** a compatible installed pack is opened with the registry unreachable and no
  model eligible
- **THEN** reading, authored questions and deterministic validators work from local
  content, cached metadata is labelled stale, and only network activities show
  unavailable
