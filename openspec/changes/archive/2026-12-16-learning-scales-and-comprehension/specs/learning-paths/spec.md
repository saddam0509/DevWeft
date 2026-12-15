## ADDED Requirements

### Requirement: Three scales compose over one primitive set

Learning is composed at one of three scales over one primitive set: an individual Challenge,
an extended Lab, or a multi-session Mission. Each instance SHALL declare its scale and an
advisory time estimate. Scale SHALL change composition and guidance only, never checks,
permissions, eligibility or progress rules; estimated and elapsed time SHALL NOT advance or
penalise progress. (DW-026; EDU-02; AC-42; ADR-017, ADR-026)

#### Scenario: One of each scale runs on the shared runtime (EDU-02, AC-42)

- **WHEN** a learner starts a Challenge, a Lab and a Mission pack built from the same
  primitives
- **THEN** all three run through the same instance lifecycle, and each records its evidence
  in its own instance

#### Scenario: Scale changes composition, not the rules

- **WHEN** the same content is offered as a Lab instead of a Challenge
- **THEN** its checks, sandbox floor, assistance recording and progress rules are identical,
  and only its composition and declared estimate differ

#### Scenario: Estimates never move progress

- **WHEN** a learner finishes a Challenge well past its estimate, or instantly
- **THEN** progress follows the verified evidence exactly as estimated, with no bonus or
  penalty for the time taken, and the estimate is shown as advisory only

### Requirement: Comprehension follows Predict–Run–Investigate–Modify–Make

Comprehension exercises SHALL follow Predict–Run–Investigate–Modify–Make: the learner records
a prediction before any run or answer is revealed, explains the observed behaviour in their
own words, modifies the code, then makes a variation. Prediction, explanation, modification
and variation evidence SHALL each be recorded. (DW-026, DW-022; EDU-06; AC-22; ADR-026)

#### Scenario: Prediction precedes the run (AC-22)

- **WHEN** a learner is shown code, e.g. a filter, and asked to predict its result
- **THEN** their prediction is stored before the host-reviewed fixture runs or any answer is
  revealed, and the attempt evidence contains both the prediction and the actual result

#### Scenario: Explain, modify, then make

- **WHEN** the actual result differs from the prediction
- **THEN** the learner explains the difference in their own words before modifying the code
  in the exercise workspace, and then implements a variation checked by the exercise's
  validator

#### Scenario: A missing step cannot complete comprehension

- **WHEN** an exercise is submitted with prediction and run evidence but no explanation or
  variation
- **THEN** the comprehension requirement stays open, the missing step is named, and progress
  from the recorded steps is preserved

### Requirement: Comprehension works on a copy of the learner's code

A comprehension exercise SHALL be contextualised from the learner's actual project code by
copying the chosen code into a disposable exercise workspace. The exercise SHALL NOT mutate
the project while predicting, investigating or modifying; the learner applies an accepted
variation explicitly. (DW-026, DW-025; EDU-06; AC-22; ADR-022)

#### Scenario: Exercise never touches the project

- **WHEN** a learner modifies code inside a comprehension exercise
- **THEN** only the disposable exercise copy changes, the project files are byte-identical,
  and the variation reaches the project only if the learner explicitly applies it

#### Scenario: Context comes from real project code

- **WHEN** a learner starts a comprehension exercise on a function in their own project
- **THEN** the exercise presents that function's code and data, not unrelated textbook
  samples, and its evidence links back to the copied source

#### Scenario: Exercise workspace is disposable

- **WHEN** a learner resets a comprehension exercise
- **THEN** only the exercise workspace and its learner records are discarded, and prior
  evidence in the project and other instances is untouched

### Requirement: CS fundamentals are embedded in project work

CS fundamentals — algorithms, data structures, complexity, OOP/functional, OS, memory,
filesystem, database, concurrency, networking and distributed systems — SHALL be taught
through project-linked code, SQL or algorithm exercises, each with an explanation, a
host-reviewed test and an optional deeper study path. A fundamentals exercise detached from
the learner's artefacts SHALL NOT by itself satisfy the requirement. (DW-026, DW-022; EDU-12;
ADR-013, ADR-026)

#### Scenario: Project-linked fundamentals exercise

- **WHEN** a learner whose project stores apartments in SQLite meets the database
  fundamentals exercise
- **THEN** it presents the project's actual schema and queries, an explanation tied to them,
  and a host-reviewed SQL test over the exercise copy

#### Scenario: Detached theory does not satisfy the requirement

- **WHEN** a pack offers a fundamentals question with no link to the learner's artefacts
- **THEN** it may be read as optional study, but it does not verify the fundamentals
  requirement and the missing project-linked evidence is named

#### Scenario: Deeper study stays optional

- **WHEN** a learner passes a fundamentals exercise's test
- **THEN** the requirement verifies on the project-linked evidence, and the deeper study
  path is offered as optional, never as a gate

### Requirement: Professional skills use scratch workspaces and validated commands

Professional productivity skills — terminal, Linux, Git, editor/debugger, JSON/YAML as data,
regex, HTTP, docs, scripting and environments — SHALL be taught through a scratch repository
and validated commands in an isolated workspace, with platform-specific alternatives. The
learner's real repositories, configuration and credentials SHALL NOT be touched. (DW-026,
DW-025; EDU-13; ADR-022, ADR-023)

#### Scenario: Git conflict lab in a scratch repository (EDU-13)

- **WHEN** a learner starts the Git conflict lab
- **THEN** a scratch repository with a planted conflict is created in the isolated
  workspace, and the learner resolves it there while their real repository stays untouched

#### Scenario: Terminal challenge validates commands, not keystrokes

- **WHEN** a learner works through a terminal challenge in the scratch workspace
- **THEN** each command's effect is validated by host-reviewed checks in that workspace, and
  a failing command shows what was checked and why it failed

#### Scenario: Platform alternatives are offered

- **WHEN** an exercise's command has no equivalent on the learner's platform, e.g. a
  POSIX-only shell idiom on Windows
- **THEN** the platform-appropriate alternative is presented, or the step is labelled
  unavailable on this platform with the reason — never silently skipped

### Requirement: Every scale activity is checked only at the sandbox floor

Every scale activity SHALL be checked only by host-reviewed validators and actions under the
pack-trust sandbox floor: packs execute no code, runners and validators run only at their
required level with no L0 fallback, and a missing level or interpreter SHALL refuse honestly
with a deterministic alternative where one is authored. (DW-026, DW-025; EDU-02, EDU-06;
AC-19; ADR-021, ADR-022)

#### Scenario: Required level unavailable refuses honestly (AC-19)

- **WHEN** a Lab requires L1 execution but only reduced isolation is available
- **THEN** the Lab is blocked naming the required level, no process starts, and its authored
  deterministic alternative, if any, stays available

#### Scenario: Missing interpreter is not assumed

- **WHEN** an exercise needs an optional pack runtime (Pyodide, Blockly, JupyterLite) that
  is not installed, or a Group B tool (QEMU, containerlab, Mininet, Renode, Godot, OpenTofu)
  that is absent
- **THEN** the step is refused as unavailable naming the missing runtime — detect-only tools
  show `install X to unlock` — and no download, install or network call is attempted to
  obtain it

#### Scenario: Pack code never runs

- **WHEN** a pack ships executable content in a Challenge, Lab or Mission body
- **THEN** the pack is refused at load as the trust change settles, and only host-reviewed
  validator references may affect evidence

### Requirement: Evidence, assistance and assessment rules hold at every scale

At every scale, progress SHALL derive only from evidence, assistance SHALL be recorded per
attempt, and assessment evidence SHALL obey the product-evidence cap: passing product checks
alone SHALL NOT raise competency above `developing`. Deterministic activities SHALL run
offline; any model step SHALL be eligible-only, labelled and optional. (DW-026, DW-021;
EDU-02, EDU-06, EDU-12, EDU-13; AC-15, AC-20; ADR-021, ADR-026, ADR-035)

#### Scenario: Offline deterministic run at every scale (AC-15)

- **WHEN** a learner opens a Challenge, a Lab and a Mission with no network and no eligible
  model
- **THEN** reading, authored questions and deterministic validators work from local
  content, and only network or model steps show unavailable with their reason

#### Scenario: Product pass alone caps competency

- **WHEN** all product checks of a Mission pass but the learner cannot explain the work
- **THEN** the product evidence shows passed, the competency stays at `developing` or below
  with the gap named, exactly as the assessment change settles

#### Scenario: Assistance is recorded per attempt at every scale

- **WHEN** a learner attempts a Lab under `practice-with-hints` after a Challenge under
  `full-guidance`
- **THEN** each attempt's assistance level and hint depth are recorded unchanged, and model
  steps, when used, are labelled eligible-model output with no paid fallback (AC-20)
