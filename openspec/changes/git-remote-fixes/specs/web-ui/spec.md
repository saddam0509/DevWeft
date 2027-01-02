## ADDED Requirements

### Requirement: Choosing branches and commenting in Git & GitHub
The Git & GitHub tab SHALL offer the branch of every started task, push only the branches the user selects, open a pull request for the branch the user selects, show all returned issues and let the user comment on an issue. (DW-014; ADR-019, ADR-028)

#### Scenario: Push one branch
- **WHEN** the user selects one of several branches and confirms
- **THEN** only that branch is pushed

#### Scenario: Nothing selected
- **WHEN** no branch is selected for a push or a pull request
- **THEN** the matching button is disabled and the reason is shown

#### Scenario: Comment on an issue
- **WHEN** `comment-issues` is approved and the user submits an issue number and text
- **THEN** the comment is sent and the result is shown

#### Scenario: Comment scope missing
- **WHEN** `comment-issues` is not approved
- **THEN** the comment control is disabled and the missing scope is named

#### Scenario: Outcome in a collapsed list
- **WHEN** a branch beyond the first five has a push outcome
- **THEN** that row and its outcome are shown

#### Scenario: Typing a URL
- **WHEN** the user types `https://github.com/` one character at a time with SSH selected
- **THEN** the method changes to `gh` once the host is complete
