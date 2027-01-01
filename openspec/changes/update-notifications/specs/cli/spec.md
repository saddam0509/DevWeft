## ADDED Requirements

### Requirement: Update check
DevWeft SHALL check the latest GitHub release at most once per 24 hours, send no personal data, stay silent when offline, and SHALL skip the check when `updates.check` is false or `DEVWEFT_NO_UPDATE_CHECK=1`.

#### Scenario: Newer release found
- **WHEN** the cached or fetched latest release is newer than the running version
- **THEN** commands report that the update is available, on stderr only, never in `--json` output

#### Scenario: Offline
- **WHEN** the release check fails or times out
- **THEN** no message is shown and the command behaves normally

### Requirement: One-step update
`devweft upgrade` with no path SHALL download the latest release asset for the platform, verify it against SHA256SUMS and install it through the existing side-by-side upgrade with rollback; an npm install SHALL get the exact npm command.

#### Scenario: Checksum mismatch
- **WHEN** the downloaded asset does not match SHA256SUMS
- **THEN** nothing is replaced and the error says the download was refused

#### Scenario: Rollback
- **WHEN** the user runs `devweft upgrade --rollback` after an update
- **THEN** the previous binary is restored
