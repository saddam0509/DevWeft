# Spec Delta

## ADDED Requirements

### Requirement: Auto-integrate choice when adding a project
The web project registration form SHALL offer an unchecked "Integrate automatically after a passed review" checkbox with help text saying it merges into `ai/integration` and that merging into the target branch stays manual. (DW-003, DW-014; ADR-019, ADR-028)

#### Scenario: Register with it on
- **WHEN** a person checks the box and registers the project
- **THEN** the project is created with auto-integrate on and the box is unchecked the next time the form opens

#### Scenario: Picking a folder keeps the choice
- **WHEN** a person checks the box and then picks a repository in the folder browser
- **THEN** the box is still checked

#### Scenario: Registration refused
- **WHEN** the controller refuses the registration
- **THEN** the form shows the refusal and keeps the checkbox value

### Requirement: Auto-integrate control in Settings
Web Settings SHALL show the current project's auto-integrate setting and let the user change it. Turning it on from a remote session SHALL ask for the passkey first. (DW-003, DW-014; ADR-019, ADR-046)

#### Scenario: Change in Settings
- **WHEN** a local user turns the setting on
- **THEN** the control shows on and the state is still on after a reload

#### Scenario: Remote session
- **WHEN** a remote session turns the setting on and confirms with the passkey
- **THEN** the control shows on

#### Scenario: Passkey cancelled or missing
- **WHEN** the passkey prompt is cancelled or the phone has no registered passkey
- **THEN** the control stays off and shows why

#### Scenario: Save or load fails
- **WHEN** loading or saving the setting fails
- **THEN** the control shows the error and does not claim a value the controller did not confirm

### Requirement: Web review shows automatic integration
When auto-integrate is on, every web pass confirmation SHALL say the task will also be integrated into `ai/integration`. After the pass the UI SHALL show the merge SHA or the refusal reason, and activity views SHALL label the integration as automatic. (DW-003, DW-024; ADR-019, ADR-028)

#### Scenario: Confirmation and success
- **WHEN** a person confirms a pass on Reviews or the task page and the merge is clean
- **THEN** one review command is sent and the notice shows the short merge SHA

#### Scenario: Refusal
- **WHEN** the automatic attempt is refused
- **THEN** the notice says the review passed but integration did not happen, with the reason, and the task offers its usual actions for that state

#### Scenario: Setting cannot be read
- **WHEN** the UI cannot read the setting before confirming
- **THEN** the confirmation says the task may also be integrated if the setting is on

#### Scenario: Activity label
- **WHEN** an `integration-recorded` event has `trigger: auto`
- **THEN** the activity entry says the integration was automatic

## MODIFIED Requirements

### Requirement: Review controls reflect supported actions

Web and terminal clients SHALL expose supported local review verdicts and eligible local integration to authorised users with explicit confirmation; with auto-integrate on, the pass confirmation also confirms integration. Protected merge SHALL remain fenced and SHALL be clearly distinguished from local integration (ADR-019, ADR-020, ADR-028, ADR-041).

#### Scenario: Human submits a local review

- **WHEN** an authorised user confirms a review verdict
- **THEN** the client sends one supported command and shows the actual result

#### Scenario: Protected merge is unavailable

- **WHEN** protected merge cannot be authorised
- **THEN** the client communicates that boundary without sending an invalid approval command

#### Scenario: One confirmation covers pass and integration

- **WHEN** auto-integrate is on and an authorised user confirms a pass
- **THEN** the client sends one review command and shows the integration result

### Requirement: Settings section is live with doctor

The Settings section SHALL be a live view (not a coming-next placeholder): it SHALL show device summary from discovery when available (or an explicit empty/unavailable state), current project context, and the platform doctor checks/outbound destinations from `GET /v1/doctor`, without offering repository or protected settings mutations; the per-project auto-integrate control is allowed. (DW-002, DW-003, DW-024; ADR-019, ADR-028, ADR-032, ADR-041)

#### Scenario: Settings loads doctor checks
- **WHEN** an admitted user opens Settings while the doctor route is present
- **THEN** the view lists each check with ok/warn/fail status and outbound destinations, or an explicit error/empty state — never a blank panel or coming-next fixture

#### Scenario: Settings refuses repository settings mutation
- **WHEN** the user attempts a repository or protected settings change from Settings
- **THEN** no mutation is sent that would change repository settings, and any refused action shows the existing refusal envelope or a clear non-actionable note

#### Scenario: Doctor route missing degrades Settings
- **WHEN** Settings opens and `GET /v1/doctor` answers 404 or is unreachable
- **THEN** Settings still renders device/project context (or empty) and shows an explicit doctor-unavailable state instead of a perpetual spinner

### Requirement: Tasks state column and review-versus-verified honesty
The Tasks view SHALL label every row's state with symbol and label in the State column and SHALL NOT show a separate status legend;
the task sheet SHALL state that an `awaiting-review` task is implemented and needs a
review pass before it counts as verified, and SHALL state that merging to a protected
branch remains the human's action in Git. Review, integrate and create behaviour SHALL
follow the controller rules, including auto-integrate. (DW-003, DW-024, DW-021; ADR-041, ADR-027).

#### Scenario: State column labels every row
- **WHEN** the Tasks view renders tasks
- **THEN** each row's State cell shows its icon and label and no "Status guide" row precedes the table

#### Scenario: Awaiting-review sheet distinguishes implemented from verified
- **WHEN** a task in `awaiting-review` is opened
- **THEN** the sheet says it is implemented and needs review to be verified, and no verified claim is made
