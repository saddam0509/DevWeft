## ADDED Requirements

### Requirement: Learn chapter verify collects the check inputs
The web Learn mission view SHALL, when a learner activates "Verify checks" on a chapter whose registered checks need input, show labelled inline fields in that chapter card before anything is sent: a checkbox "I have finished this chapter" for learner-confirms, and text fields for file-exists (path), openspec-valid (change name), tests-pass (test command) and url-responds (URL). A chapter whose checks need no input (git-has-commit) SHALL verify at once. (DW-026, DW-003; ADR-019)

#### Scenario: Fields appear for learner-confirms
- **WHEN** a learner presses "Verify checks" on Problem discovery
- **THEN** the chapter card shows the "I have finished this chapter" checkbox, a Verify button and a Cancel button, and no request is sent yet

#### Scenario: Cancel sends nothing
- **WHEN** the verify fields are open and the learner presses Cancel
- **THEN** the fields close and no request is sent

### Requirement: Learn verify sends the inputs in the request body
The Verify button SHALL send the values in the verify request body (`confirmed: true`, `path`, `change`, `testCommand`, `url`) and SHALL stay disabled while a field is empty or the box is unchecked. The test command SHALL be split on whitespace into an argv array, shown to the learner, and never sent as a shell string. Other verbs SHALL send an empty body. (DW-026; ADR-019, ADR-041)

#### Scenario: Learner confirms a chapter
- **WHEN** a learner ticks "I have finished this chapter" and presses Verify
- **THEN** the verify request body is `{"confirmed": true}`

#### Scenario: File path is sent
- **WHEN** a learner enters `plan.md` for Product planning and presses Verify
- **THEN** the verify request body is `{"path": "plan.md"}`

#### Scenario: Test command is argv
- **WHEN** a learner enters `npm test` as the test command
- **THEN** the form shows `["npm","test"]` and the verify body carries `testCommand: ["npm", "test"]`

#### Scenario: Empty input sends nothing
- **WHEN** a field is empty or the box is unchecked
- **THEN** the Verify button is disabled and no request is sent
