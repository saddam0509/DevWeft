## ADDED Requirements

### Requirement: Lease check runs on native Windows
`devweft_watchdog.py lease check` SHALL run on native Windows using a portable exclusive file lock (`fcntl.flock` on Linux and macOS, `msvcrt.locking` on Windows) with the same lease semantics; supervisor commands that need `/proc`, POSIX signals or managed terminals MAY remain Linux/macOS only. (ADR-040, ADR-023)

#### Scenario: Lease check on Windows
- **WHEN** an architect runs `python scripts/ops/devweft_watchdog.py lease check` on native Windows with no lease file
- **THEN** the script imports without `fcntl` and reports that no lease file exists, exit 0

#### Scenario: Linux locking is unchanged
- **WHEN** the watchdog runs on Linux
- **THEN** lease and run locks use `fcntl.flock` exactly as before, and the CI watchdog unit tests pass
