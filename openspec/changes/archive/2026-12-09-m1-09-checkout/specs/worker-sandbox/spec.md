## MODIFIED Requirements

### Requirement: Checkout cloning never exposes main
The system SHALL keep the main repository unmounted inside sandboxes: the per-task shared clone is mounted writable and the main object store read-only, and a worker committing in its clone SHALL NOT move the main branch. (ADR-022; PRD DW-009; PRD DW-014)

#### Scenario: Clone commit leaves main untouched
- **WHEN** an L1 worker commits in its shared clone and tries to move `main`
- **THEN** the commit succeeds in the clone and the main repository's `main` ref is unchanged

#### Scenario: Main refs and tree are never mounted
- **WHEN** a worker inspects its mounts at L1
- **THEN** no main-repository ref or working-tree path is writable

#### Scenario: L1 worker cannot write the main repository through the clone mounts
- **WHEN** an L1 worker with the provider's writable clone mount and read-only object-store mount tries to write into the main repository working tree or its `.git` directory
- **THEN** every such write is refused, no file appears in the main repository, and a commit inside the clone still succeeds

#### Scenario: Git is invoked without a shell
- **WHEN** the provider creates or removes a checkout
- **THEN** the `git` CLI is spawned with an argument array and no shell, so repository paths and slugs cannot be interpreted as shell syntax

### Requirement: All processes start only through SandboxBackend
The system SHALL start every process it spawns itself through `SandboxBackend.run(spec, level)`, where `spec` lists the command, writable paths, read-only paths, network on or off and the environment; no other module SHALL spawn processes. Exceptions: the `agent-manager` adapter (labelled `runner-native`) and the controller's own `git` calls on the user's repository for checkouts, run with argument arrays and no shell. (ADR-038; ADR-022; PRD DW-022)

#### Scenario: Worker start goes through the backend
- **WHEN** the controller starts a worker
- **THEN** the process is created by `SandboxBackend.run` with the declared mounts, network setting and environment

#### Scenario: Direct spawn outside the backend is refused by the design
- **WHEN** any module other than `SandboxBackend` or the `agent-manager` adapter's CLI call attempts to spawn a process
- **THEN** the change's design states no such path exists and the lint/CI check flags it

#### Scenario: Checkout git calls are host operations
- **WHEN** the checkout module creates or removes a task checkout
- **THEN** it runs `git` directly with an argument array and no shell, and never starts a worker process
