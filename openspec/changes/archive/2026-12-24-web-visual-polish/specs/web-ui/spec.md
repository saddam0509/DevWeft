## ADDED Requirements

### Requirement: Setup renders in the app shell with working step navigation
The web UI SHALL render the Setup section inside the normal application shell, with the sidebar and top bar shown as on every other section. Every step in the Setup step navigation other than the current one SHALL open its step when activated; opening a later step SHALL mark the steps passed over as skipped and SHALL keep every durable answer. (DW-003, DW-006, DW-024; ADR-019, ADR-041)

#### Scenario: Setup keeps the sidebar
- **WHEN** a person opens `#/setup`
- **THEN** the sidebar and top bar are shown and the Setup step content renders in the main area

#### Scenario: A later step opens from the step navigation
- **WHEN** a person on the Detect step activates the "Add a key" step
- **THEN** the Add a key step is shown and the Profile and Recipe steps show as skipped

### Requirement: Task activity is a filterable, coloured timeline
The task Activity tab SHALL show the task's events newest first as a timeline; each event SHALL show a family icon and colour (lifecycle, agent, review, integration, spec, problems), its label, the actor as a chip and its relative and absolute time. The timeline SHALL offer family filters with counts, keep its header visible and scroll in its own container. Event text SHALL render as text, never as HTML. (DW-003, DW-024; ADR-019)

#### Scenario: A failed transition stands out
- **WHEN** a task has a transition event to `failed`
- **THEN** the event shows in the problems family colour and the Problems filter lists it

### Requirement: Event payloads render as readable details
Each timeline event with a payload SHALL offer collapsible details that render short values as key/value rows and nested or long values as code blocks, never as one raw JSON line. (DW-003, DW-024; ADR-019)

#### Scenario: Payload details are readable
- **WHEN** an `attempt-launched` event carries an owner and a nested environment object
- **THEN** its details show `owner` as a key/value row and the nested object in a JSON code block

### Requirement: Task overview presents a status banner and a structured contract
The task Overview tab SHALL show a status-aware banner naming the state and the next step, and SHALL present the task contract as separate sections (objective, acceptance criteria, in scope, out of scope, expected tests) each with its own heading colour and icon. Acceptance criteria SHALL render as a checklist that shows as met only when the task is verified (reviewed, integrated, approved-merge, done or completed). (DW-003, DW-024; ADR-019)

#### Scenario: Review banner
- **WHEN** a person opens the Overview of an `awaiting-review` task
- **THEN** the banner reads "Ready for review" and points to the Changes tab

#### Scenario: Checklist state
- **WHEN** a task with acceptance criteria is `running`
- **THEN** the checklist is labelled as not yet verified and no criterion shows a tick

### Requirement: Code, long values and tables never widen the page
The web UI SHALL render multi-line code and payload values in a shared code block with a language label, a copy control and its own scroll, SHALL render paths and identifiers as mono chips that wrap, SHALL place wide tables in a container that scrolls horizontally by itself, and SHALL style scrollbars thinly with theme tokens. The page itself SHALL NOT scroll horizontally. (DW-003, DW-024; ADR-019)

#### Scenario: Long payload line
- **WHEN** an event payload holds a 2,000-character single-line value
- **THEN** the value scrolls inside its code block and the page width is unchanged

#### Scenario: Wide licences table on a phone
- **WHEN** the About tab is shown at 390px wide
- **THEN** the licences table scrolls inside its wrapper and the page does not scroll sideways

### Requirement: One tab style across the web UI
Every tab strip (area tabs, project tabs, task tabs) SHALL share one style: an optional icon, the label, an accent underline on the selected tab and an optional count badge. Tab strips SHALL support arrow keys, Home and End as WAI-ARIA tabs. (DW-003, DW-024; ADR-019)

#### Scenario: Keyboard on task tabs
- **WHEN** focus is on the Overview task tab and the person presses End
- **THEN** the Evidence tab is selected and focused
