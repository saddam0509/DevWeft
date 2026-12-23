## ADDED Requirements

### Requirement: Hash routes address every page and task

The web UI SHALL keep its location in the URL hash (ADR-019; DW-003): project pages under `#/p/:project/…` (overview, tasks, `tasks/:id/:tab`, reviews, chat, activity) and workspace pages under `#/agents`, `#/connections`, `#/knowledge`, `#/learn`, `#/settings` and `#/setup`. Task list filters SHALL live in the query (`?state=&q=`). Back, refresh and a pasted link SHALL restore the same page; an unknown route SHALL fall back to the project overview.

#### Scenario: Refresh keeps the page

- **WHEN** the user is on `#/p/demo-alpha/tasks/alpha-05/changes` and reloads
- **THEN** the task page for `alpha-05` opens on the Changes tab

#### Scenario: Back returns to the previous page

- **WHEN** the user opens Tasks, then a task, then presses Back
- **THEN** the Tasks list shows again with the same filters

#### Scenario: Unknown route

- **WHEN** the hash is `#/does/not/exist`
- **THEN** the router resolves to the selected project's overview without an error

### Requirement: Task list search and filters refetch

The Tasks list SHALL refetch when the search text (debounced 200 ms) or the state filter changes, sending `q` and `status` to the existing list route (DW-003; WUX-01).

#### Scenario: Search narrows the rows

- **WHEN** the user types `alpha-07` in the task search
- **THEN** a list request carrying `q=alpha-07` is sent and only matching rows render

### Requirement: Task page with changes and activity

A task SHALL open as a page with the tabs Overview, Changes, Activity and Evidence (DW-003, DW-024; ADR-019). Changes SHALL list changed files with +/− counts and show the selected file's unified diff as inert text. Activity SHALL list task events and conversation, and the agent transcript from `GET /v1/tasks/:id/transcript` when that route answers; a 404 or 501 SHALL render "Transcript not available yet", not an error.

#### Scenario: Diff split by file

- **WHEN** the task diff touches two files
- **THEN** the Changes tab lists both paths with their +/− counts and shows the first file's hunks

#### Scenario: Empty diff

- **WHEN** the task branch has no changes
- **THEN** the Changes tab shows an empty state "No changes on the task branch yet"

#### Scenario: Transcript route missing

- **WHEN** `GET /v1/tasks/:id/transcript` returns 404
- **THEN** the Activity tab still lists events and shows "Transcript not available yet"

### Requirement: Connection status follows the event stream

The top bar SHALL show Connected, Reconnecting or Offline from the live `/v1/events` stream state (ADR-018; DW-021; WUX-05). A stream error SHALL show Reconnecting at once; no successful reconnect within 10 s, or a failed `/v1/version` probe, SHALL show Offline with a Retry action. A reopened stream SHALL show Connected.

#### Scenario: Controller stops

- **WHEN** the controller process stops while the UI is open
- **THEN** the status changes from Connected to Reconnecting and then Offline, never staying Connected

### Requirement: One component system with self-hosted fonts

The web UI SHALL use self-hosted Geist, Geist Mono and Inter fonts served same-origin (ADR-041, ADR-028), one implementation per control (Button, Input, Select, Table, Tabs, Sheet, Dialog, Toast, Tooltip, StatusBadge, EmptyState, Skeleton), 4 px-scale spacing, at most ten font sizes, opaque menus and dialogs, a visible focus ring, and 120–220 ms motion reduced to opacity under `prefers-reduced-motion` (DW-021).

#### Scenario: Font sizes stay within the scale

- **WHEN** the stylesheet is scanned
- **THEN** it declares no more than ten distinct `font-size` values

#### Scenario: Row menu never empty

- **WHEN** a task has no available actions
- **THEN** its row shows no actions menu instead of an empty popover

### Requirement: Status labels come from one map

Every view SHALL take a task status's label, tone and icon from one `statusMeta` map, so the same task shows the same label on Overview, Tasks, Reviews and the task page (DW-003; WUX-07).

#### Scenario: Held task

- **WHEN** a task is held
- **THEN** Overview and Tasks both label it with the same text from the map

### Requirement: Session terminal placeholder boundary

The routes `#/agents/sessions` and `#/p/:project/chat/:session` SHALL mount a `SessionTerminal` component that, until the ADR-044 sessions API exists, renders an explicit "Live sessions are not available yet" state and sends no input anywhere (ADR-044).

#### Scenario: Sessions page before the API

- **WHEN** the user opens `#/agents/sessions`
- **THEN** the page shows the not-available state and no terminal or input control

### Requirement: Setup opens on first run

Setup SHALL be a full-screen route `#/setup`, reachable from the sidebar and palette, and SHALL open automatically once when discovery reports no usable provider and the user has not dismissed it (DW-003, DW-006).

#### Scenario: First run

- **WHEN** the UI loads with no usable provider and no stored dismissal
- **THEN** the location becomes `#/setup`
