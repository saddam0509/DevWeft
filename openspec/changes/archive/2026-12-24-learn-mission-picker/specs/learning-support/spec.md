## ADDED Requirements

### Requirement: Any installed mission is usable everywhere
The TUI and the web SHALL let a learner pick any installed mission, and the single binary SHALL install bundled packs like the source install.

#### Scenario: Pick a mission in the TUI
- **WHEN** two missions are installed and the learner opens Learn in the TUI
- **THEN** both are listed, and choosing the second shows its chapters, lessons and verify actions

#### Scenario: Reload keeps the mission
- **WHEN** the learner reloads the web page while a mission is open
- **THEN** the same mission is shown
