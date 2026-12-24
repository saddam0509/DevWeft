## ADDED Requirements

### Requirement: Review and integration from the terminal
`devweft task diff <id>` SHALL print the task diff and `devweft task integrate <id>` SHALL merge a reviewed task into `ai/integration` through the loopback API. (DW-003; ADR-020, ADR-028)

#### Scenario: Diff of an integrated task
- **WHEN** `task diff` runs for an integrated task whose clone is gone
- **THEN** the saved diff is printed

### Requirement: Upgrade installs side by side with rollback
`devweft upgrade <binary>` SHALL verify the candidate answers `version`, relink the launcher atomically and restore the previous target if the relinked launcher fails; `--rollback` SHALL restore it on request. It downloads nothing and refuses on Windows. (DW-003; ADR-023)

#### Scenario: Broken candidate
- **WHEN** the candidate does not answer `version`
- **THEN** nothing changes

### Requirement: First run names a missing runner
With no runner configured, `status` SHALL name the fix, `start --free-route` SHALL apply the free gateway recipe only on that flag, and `setup accounts` SHALL create accounts only after confirmation and report a failed sign-in. (DW-006; ADR-021)

#### Scenario: Sign-in fails
- **WHEN** the sign-in command is refused
- **THEN** the command exits non-zero and does not print "signed in"
