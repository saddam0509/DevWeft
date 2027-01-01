## ADDED Requirements

### Requirement: Update available banner
The web UI SHALL show a dismissible banner when a newer DevWeft release is available, with links to the release notes and to update instructions, and SHALL not show it again for that version once dismissed.

#### Scenario: New version
- **WHEN** `/v1/update` reports a newer version
- **THEN** the banner shows the version with "What's new" and "How to update"
