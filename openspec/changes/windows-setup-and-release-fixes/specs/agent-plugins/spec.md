## ADDED Requirements

### Requirement: Plugin state is shown plainly and refreshed after install
The catalogue SHALL report an agent that discovery found missing as `installed: false`, not installable, with the reason `<agent> is not installed on this computer`. A successful install SHALL re-scan discovery before the catalogue is read again. The web UI SHALL describe a null state as the agent CLI not answering, and a pointer-file install as a success. (DW-005; ADR-042)

#### Scenario: Agent not on this computer
- **WHEN** discovery reports Claude Code not installed
- **THEN** each plugin row for Claude Code says not installed, offers no install button, and names the reason

#### Scenario: State after install
- **WHEN** a human installs TokenEconomizer for OpenCode and it succeeds
- **THEN** the next catalogue read reflects the new discovery scan

#### Scenario: Pointer-file install reads as success
- **WHEN** the symlink is refused with `EPERM` and a pointer file is written
- **THEN** the message starts "TokenEconomizer installed for OpenCode." and explains the pointer file without an error code
