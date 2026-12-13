## ADDED Requirements

### Requirement: Log files are owner-only
On POSIX hosts the logger SHALL create the controller log and every per-task worker log file with mode `0600`, independent of the process umask, matching the `0700` log directories. (R-M01 F-03; MM-19; DW-023)

#### Scenario: Log files are owner-only
- **WHEN** the logger writes its first controller line and first worker line under umask `0002`
- **THEN** both files exist with mode `0600`
