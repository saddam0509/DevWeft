## ADDED Requirements

### Requirement: Mission lessons are readable
The web and the TUI SHALL show each installed mission chapter's lesson text, the stakeholder briefs and the glossary, served by `GET /v1/learning/projects/:projectId/missions/:missionId/content` from the installed mission folder only.

#### Scenario: Read the current chapter
- **WHEN** a learner opens an enrolled mission
- **THEN** the current chapter's lesson is shown expanded with its goal and the evidence it asks for

#### Scenario: Path confinement
- **WHEN** the mission manifest names a content path outside the mission folder
- **THEN** that entry is omitted and no file outside the folder is read

### Requirement: Interviews and mentor hints
The Learn view SHALL let a learner interview each synthetic stakeholder brief and ask a mentor for chapter hints through a chat seeded only with the brief or chapter text, using the person's configured chat route.

#### Scenario: Interview a resident
- **WHEN** the learner chooses Interview on the resident brief
- **THEN** a chat opens whose first context is that synthetic brief and replies stay in character
