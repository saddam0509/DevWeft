## MODIFIED Requirements

### Requirement: GitHub connect without tokens (DW-014; ADR-028)
The project's Git tab SHALL run pull request and issue actions through the selected Git account, SHALL never display a token, and SHALL state that merges to protected branches stay human-approved. Tokens are entered only on the Git accounts page, in a write-only field. (DW-014; ADR-028, ADR-041)

#### Scenario: Open PR reports the URL
- **WHEN** the user opens a pull request for a task branch
- **THEN** the returned PR URL is shown and no token is displayed

#### Scenario: Missing read-issues scope refuses visibly
- **WHEN** the remote lacks the `read-issues` scope
- **THEN** the issues control is disabled with the missing scope named
