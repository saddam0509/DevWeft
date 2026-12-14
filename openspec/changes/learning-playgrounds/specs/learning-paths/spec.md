## ADDED Requirements

### Requirement: Playgrounds run a deterministic step, predict, modify, reset loop

A playground SHALL run an authored deterministic simulation with `step`, `predict`,
`modify`, `reset` and `observe` actions over local state, recording each action as
instance evidence. The same seed and actions SHALL replay the same states and
observations; completion SHALL derive only from recorded evidence. (DW-026; EDU-03;
AC-23; ADR-026)

#### Scenario: API request flow stepped and observed

- **WHEN** a learner steps an API request-flow playground, predicts the response, modifies
  the request and observes the result
- **THEN** each action is recorded as evidence, the playground verifies on that evidence,
  and replaying the same seed with the same actions yields the same states

#### Scenario: Reset restores only the playground

- **WHEN** a learner resets a playground mid-exercise
- **THEN** only the playground state and its learner records are discarded, and the
  learner's project, other instances and shared evidence are untouched

#### Scenario: Viewing advances nothing

- **WHEN** a learner reads every playground instruction without submitting evidence
- **THEN** playground progress is unchanged and the missing evidence is named

### Requirement: Playground comprehension records prediction before any run

Where a playground carries a comprehension exercise, the learner SHALL record a prediction
before any run or answer is revealed, then modify the playground state or code; the
PRIMM evidence order of `learning-scales-and-comprehension` SHALL apply unchanged.
Notebook and starter cells from a pack are learner-editable data: they SHALL run only on
explicit learner action inside the frame, never automatically.
(DW-026, DW-022; EDU-03, EDU-06; AC-22; ADR-026)

#### Scenario: Prediction precedes the run (AC-22)

- **WHEN** a learner is asked to predict a filter result inside a playground
- **THEN** their prediction is stored before the host-reviewed run executes or any answer
  is revealed, and the attempt evidence contains both the prediction and the actual
  result

#### Scenario: Starter cell never auto-runs

- **WHEN** a playground opens with a pack-authored notebook or starter cell
- **THEN** nothing executes until the learner explicitly runs the cell, and the
  unexecuted cell is shown as editable starter data, not as a result

#### Scenario: Missing comprehension step stays open

- **WHEN** a playground exercise is submitted with a prediction and a modification but no
  explanation of the observed behaviour
- **THEN** the comprehension requirement stays open, the missing step is named, and the
  recorded steps are preserved

### Requirement: Browser runtimes run only as Group A optional packs in a sandboxed iframe

Browser-side Python (Pyodide), block coding (Blockly) and notebooks (JupyterLite) SHALL
run only as OA-33 Group A optional packs in a sandboxed iframe with an opaque origin,
fetched on profile need, licence-gated (R-N19) and SHA-256-verified against the lock
record before running, with no network and no CDN at runtime.
(DW-025, DW-026, DW-023; EDU-03, EDU-06; ADR-019, ADR-028, ADR-035)

#### Scenario: Group A fetched only on profile need, after the licence gate

- **WHEN** a profile selects a block-coding playground and the R-N19 licence gate passes
  for that candidate
- **THEN** the optional pack is fetched for that profile only, and a clean Essential
  install with no such profile fetches nothing

#### Scenario: Digest-verified bytes, self-hosted, no network

- **WHEN** a learner runs Python in a JupyterLite playground with a clean profile
- **THEN** the pack bytes hash to the SHA-256 in the lock record before any script runs,
  execution happens in the sandboxed iframe under `connect-src 'none'`, no network call
  is made, and no learner code or data is sent to any third party

#### Scenario: Iframe is opaque-origin, never same-origin, never srcdoc

- **WHEN** a playground frame loads
- **THEN** it is a sandboxed iframe with `sandbox='allow-scripts'` and never
  `allow-same-origin`, loaded by `src` from a dedicated loopback route — never `srcdoc` —
  serving `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'`

#### Scenario: Main Web UI CSP is unchanged

- **WHEN** a playground iframe loads
- **THEN** the main Web UI response still carries the unchanged strict CSP with no
  `wasm-unsafe-eval` and nothing widened, and the widened directives exist only on the
  dedicated loopback route serving the frame

#### Scenario: Refused group reference is refused here too

- **WHEN** a playground pack references a Group B, C or D runtime by name
- **THEN** the playground is refused naming the group, and the pack is not fetched

### Requirement: Missing runtime falls back to the deterministic text alternative

When a runtime pack is not installed, or the browser context cannot run it, the playground
SHALL show its authored deterministic text alternative for the same exercise, naming the
missing runtime. Reading, stepping the authored simulation and submitting
prediction/modification answers SHALL work offline. (DW-026, DW-021; EDU-03; AC-15;
ADR-026, ADR-035)

#### Scenario: Offline fallback keeps the exercise completable

- **WHEN** a learner opens a Python playground with no network and the Pyodide pack not
  installed
- **THEN** the text alternative is shown naming the missing runtime, prediction and
  modification answers can still be submitted, and no download is attempted

#### Scenario: Installed deterministic playground works offline (AC-15)

- **WHEN** Git is unreachable and no model is eligible, and a learner opens an installed
  Git-graph playground
- **THEN** stepping, prediction and modification work from local content, and only the
  unavailable network or model steps show unavailable with their reason

### Requirement: Every visual step has keyboard and screen-reader equivalents

Every playground visual step SHALL have a screen-reader text equivalent and every action
SHALL be keyboard-operable; state SHALL NOT be conveyed by colour alone, and a
keyboard-only navigate/modify/reset run SHALL reach the same feedback as a pointer run,
with no model required. (DW-021, DW-026; EDU-03; AC-23; ADR-019, ADR-041)

#### Scenario: Keyboard-only API playground completes (AC-23)

- **WHEN** a learner navigates, modifies and resets a visual API playground using only
  the keyboard
- **THEN** each step announces its text equivalent, feedback matches the pointer run,
  and the exercise verifies on the recorded evidence

#### Scenario: Colour-only state is never the only signal

- **WHEN** a playground step changes state, e.g. a Git branch merge
- **THEN** the change is announced in text and marked by pattern or label as well as
  colour, and reduced-motion settings suppress animation without losing state

### Requirement: Playground evidence is checked only by host-reviewed validators

Playground progress SHALL be checked only by host-reviewed validators under the
pack-trust sandbox floor; browser-reported output can be forged and SHALL NOT by itself
verify evidence — verification requires the host validator's L2 re-run of the submitted
code, else the result stays self-reported. (DW-026, DW-023; EDU-03, EDU-06; AC-19;
ADR-021, ADR-022)

#### Scenario: Browser result alone does not verify

- **WHEN** a learner's notebook cell prints the expected output inside the browser
  playground
- **THEN** the playground records the observation as self-reported, and the exercise
  verifies only when the host validator re-runs the submitted code at L2 and passes

#### Scenario: Forged browser output cannot complete the exercise

- **WHEN** a frame posts a fabricated output claiming the expected result, but the host
  validator's L2 re-run of the submitted code fails or produces a different result
- **THEN** the exercise stays unverified naming the mismatch, and the fabricated output
  is recorded only as self-reported

#### Scenario: Pack script in a playground is refused

- **WHEN** a playground pack carries executable JavaScript instead of an allowlisted
  host component reference
- **THEN** the pack is refused at load naming the field, and the text alternative is
  shown

### Requirement: Playground state can never reach the learner's real project or credentials

A playground SHALL read and write only its disposable local state; the iframe SHALL NOT
reach the session cookie or token, the loopback API, the parent DOM, the vault, real
credentials, the host network, or real project files. Project changes SHALL occur only
through explicit recorded apply. (DW-026, DW-023; EDU-03, EDU-06; AC-19; ADR-022, ADR-023)

#### Scenario: Modification stays in the disposable state

- **WHEN** a learner modifies code inside a playground
- **THEN** only the playground's disposable state changes, the project files are
  byte-identical, and any apply to the project is explicit and recorded

#### Scenario: Playground cannot reach credentials, the API, or the network

- **WHEN** playground content attempts to read a credential store, call the loopback API,
  or open a network connection
- **THEN** the attempt is refused, no value is echoed, and the playground shows the
  refusal with its reason

#### Scenario: Forged or foreign message is dropped

- **WHEN** a message arrives that is not from the playground frame's `contentWindow`,
  whose `event.origin` is not `'null'`, or that fails the closed message schema
- **THEN** the parent drops it, records nothing, and no playground state changes

#### Scenario: Well-formed frame message is still untrusted data

- **WHEN** the frame posts a schema-valid observation message
- **THEN** the parent records it as untrusted learner-supplied data only, and it does not
  by itself verify any check

### Requirement: Playground assistance and offline rules compose unchanged

Playground attempts SHALL record the settled assistance level per attempt, model steps
SHALL be eligible-only, labelled and optional, and deterministic playground work SHALL
continue offline with unavailable steps labelled — composing
`learning-primitives-and-progress` and `learning-scales-and-comprehension` unchanged.
(DW-026, DW-021; EDU-03, EDU-06; AC-15, AC-20; ADR-021, ADR-035)

#### Scenario: Assistance is recorded per playground attempt

- **WHEN** a learner attempts a playground under `practice-with-hints` after an earlier
  attempt under `full-guidance`
- **THEN** each attempt's level and hint depth are recorded unchanged, and any model step
  is labelled eligible-model output with no paid fallback

#### Scenario: Quota exhaustion pauses only the AI step (AC-20)

- **WHEN** an eligible model exhausts quota mid-playground
- **THEN** the checkpoint and playground state are preserved, deterministic actions
  continue, the blocked AI step shows its unavailable reason, and no paid fallback is
  attempted
