## ADDED Requirements

### Requirement: Dependency queue drains without nudges
The controller SHALL launch each dependent task once its dependencies pass review, with no resume, retry or relaunch command, and SHALL NOT launch it earlier (DW-008, DW-009, ADR-039).

#### Scenario: Six dependent tasks drain
- **WHEN** six tasks with dependencies are planned with two worker slots and each finished task passes review
- **THEN** every task is launched exactly once and reaches `reviewed`
- **AND** no dependant launches before each dependency is reviewed

### Requirement: Held task blocks only its dependants
The controller SHALL keep launching tasks that do not depend on a held task, and SHALL NOT launch the held task or its dependants until the hold is released (DW-004, DW-009).

#### Scenario: Hold and release
- **WHEN** a ready task with a dependency chain is held
- **THEN** independent tasks finish while the held task and its dependants have no attempt
- **AND** releasing the hold lets them all finish

### Requirement: Restart mid-run does not double dispatch
After a restart the controller SHALL reconcile interrupted attempts before dispatching them again, and SHALL NOT run two attempts of one task at the same time (ADR-017).

#### Scenario: Controller stopped while workers run
- **WHEN** the controller receives SIGTERM with two attempts running and is started again
- **THEN** each interrupted attempt ends before its task's next attempt launches
- **AND** all pending tasks still finish
