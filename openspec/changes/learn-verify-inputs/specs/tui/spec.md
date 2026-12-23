## ADDED Requirements

### Requirement: TUI Learn verify asks for the check inputs
The classic TUI Learn overlay, including the workspace Learn frame, SHALL on Enter for a chapter whose first verb is verify ask for its check input first: a y / Esc confirm for learner-confirms that sends `{confirmed: true}` only on `y`, or a single-line text input for file-exists, openspec-valid, tests-pass and url-responds where Enter sends `path`, `change`, `testCommand` (whitespace-split argv) or `url` and Esc cancels. An empty input SHALL send nothing. (DW-026; ADR-020, ADR-041)

#### Scenario: Confirm step for learner-confirms
- **WHEN** a learner presses Enter on an in-progress learner-confirms chapter
- **THEN** the overlay asks "Confirm you finished <chapter>? y / Esc" and `y` sends verify with `{confirmed: true}`

#### Scenario: Text input sends the path
- **WHEN** a learner presses Enter on an in-progress file-exists chapter, types `docs/plan.md` and presses Enter
- **THEN** verify is sent with `{path: "docs/plan.md"}`

#### Scenario: Esc cancels the input
- **WHEN** the verify input is open and the learner presses Esc
- **THEN** the input closes, no request is sent and the overlay stays open

### Requirement: TUI Learn verb keys
The keys `b` block, `c` complete and `o` reopen SHALL send their verb only when the highlighted chapter's state offers it. The chapter hint and the Learn frame footer SHALL list the real keys, for example "Enter verify · b block — the server re-checks every step". (DW-026; ADR-020)

#### Scenario: Verb keys only when offered
- **WHEN** the highlighted chapter is in progress
- **THEN** `b` sends block while `c` and `o` send nothing, and on a verified chapter `c` sends complete and `o` sends reopen

#### Scenario: Hint names the keys
- **WHEN** the highlighted chapter is in progress
- **THEN** the hint reads "Enter verify · b block — the server re-checks every step" and the frame footer lists `b block`
