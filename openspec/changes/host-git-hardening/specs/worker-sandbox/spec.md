# worker-sandbox Specification Delta

## ADDED Requirements

### Requirement: Host git on agent checkouts neutralizes agent programs
The system SHALL run every host git invocation on an agent-writable per-task checkout with `-c core.fsmonitor=false`, `-c core.hooksPath=<platform null device>`, `-c core.sshCommand=false` and `-c core.pager=cat` prepended before the subcommand. (ADR-022; PRD DW-009; PRD DW-014; PRD DW-023)

#### Scenario: Tampered fsmonitor config does not execute on the host
- **WHEN** a task checkout's `.git/config` sets `core.fsmonitor` to an agent script that creates a marker file
- **THEN** a host operation on that checkout (resume `rev-parse` or leak-guard `diff`) completes without the marker being created

#### Scenario: Tampered hooksPath does not execute on the host
- **WHEN** a task checkout sets `core.hooksPath` to a directory holding an agent hook
- **THEN** the host operation completes and the agent hook does not run

### Requirement: Host git on agent checkouts ignores external diff drivers
The system SHALL add `--no-ext-diff` and `--no-textconv` to host diff/log/show invocations on agent-writable checkouts, so `diff.external` and textconv drivers defined in the checkout never execute on the host and the internal diff text is still produced. (ADR-022; PRD DW-009; PRD DW-023)

#### Scenario: External diff script is bypassed, diff still produced
- **WHEN** a task checkout sets `diff.external` to an agent script that creates a marker file
- **THEN** the host leak-guard `diff` returns normal internal diff text and the marker is absent

### Requirement: Host git on agent checkouts ignores host git configuration
The system SHALL run host git on agent-writable checkouts with `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=<platform null device>`, `GIT_TERMINAL_PROMPT=0` and `GIT_OPTIONAL_LOCKS=0` in the child environment. (ADR-022; PRD DW-023)

#### Scenario: Global config cannot smuggle a program into host git
- **WHEN** the host user's global git config names an fsmonitor or ssh program
- **THEN** a host operation on a task checkout does not execute it

#### Scenario: Normal checkout operations still work
- **WHEN** the host creates and later resumes a per-task shared clone with no tampering
- **THEN** creation and resume succeed exactly as before, with the task branch and worker commits intact

### Requirement: A tampered .git pointer fails closed before host git runs
The system SHALL validate a task checkout's `.git` entry before any host git on it: a DevWeft-created directory (alternates pointing at the expected object store) passes; a `gitdir:` file passes only if its target resolves inside the repository `worktrees/` area. (ADR-022; PRD DW-009; PRD DW-014)

#### Scenario: Redirected .git pointer is refused
- **WHEN** a task checkout's `.git` is replaced by a pointer file to a directory outside the expected repository `worktrees/` area
- **THEN** the host operation refuses with a clear pointer-validation error and no git command runs on the checkout

#### Scenario: Genuine shared-clone directory is accepted
- **WHEN** a task checkout's `.git` is the directory DevWeft created at clone time, with an alternates file pointing at the main repository object store
- **THEN** validation passes and the host operation proceeds on the hardened argv form

### Requirement: .git validation never follows symlinks
The system SHALL inspect the checkout's `.git` entry with `lstat` and SHALL NOT follow symlinks: a symlinked `.git`, a missing or malformed entry, or a pointer escaping the expected area SHALL fail closed with a clear error. (ADR-022; PRD DW-009)

#### Scenario: Symlinked .git is refused
- **WHEN** a task checkout's `.git` is a symlink to any directory, including one inside the repository
- **THEN** validation refuses with a clear error and no git command runs on the checkout

### Requirement: The trusted project repository keeps its own configuration
The system SHALL NOT harden git invocations on the user's trusted project repository (checkout creation's branch/ref operations, remote push, project registration probe); the user's own hooks and configuration for their own repository SHALL still apply. (ADR-022; ADR-038; PRD DW-014; PRD DW-023)

#### Scenario: User hooks still run for the user's own repository
- **WHEN** the host creates a task branch in the user's project repository, which has a configured `core.hooksPath`
- **THEN** the repository's configured hooks apply exactly as a plain git invocation would, and no hardening override is prepended
