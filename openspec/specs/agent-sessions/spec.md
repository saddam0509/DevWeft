# agent-sessions Specification

## Purpose
Live agent CLI sessions that DevWeft starts, shows and lets the user type into from the web UI and TUI, running on a private tmux server so they survive a controller restart and never touch the user's own tmux sessions.

## Requirements

### Requirement: Sessions run on a private tmux server

The system SHALL run each live agent session as one tmux session on a private server named `devweft-<hash of the DevWeft home>`, started with argv arrays only. Each record SHALL carry project, agent, model, cwd, branch, worktree, status and `sandbox: L0`. When tmux is missing or the host is native Windows, create SHALL fail with `sessions-unavailable`. (ADR-044, ADR-023; PRD DW-003, DW-020)

#### Scenario: A session starts in the project

- **WHEN** a person creates a session for a registered project with agent `shell`
- **THEN** a tmux session starts on the private socket in the project root, and a `running` record with `sandbox: L0` and a `session-created` event exist

#### Scenario: tmux is missing

- **WHEN** tmux is not installed and a session is created
- **THEN** the request fails with `503 sessions-unavailable` and no record is written

#### Scenario: A working directory outside the project is refused

- **WHEN** a create names a cwd outside the project root and its worktrees directory
- **THEN** the request fails with `400 bad-request` and no tmux session starts

### Requirement: Session input, screen and resize

The system SHALL return the visible screen with ANSI escapes. It SHALL deliver input as literal text, with a newline sent as Enter, or as named tmux keys from an allowlist. It SHALL resize the window to 20..500 columns and 5..200 rows. Input to a session that is not running SHALL be refused. Input text SHALL NOT be logged or written to events. (ADR-044, ADR-018; PRD DW-024)

#### Scenario: Typed text reaches the agent

- **WHEN** text `echo dw-42` and key `Enter` are sent to a running shell session
- **THEN** a following screen capture contains `dw-42`

#### Scenario: A key that is not a key name is refused

- **WHEN** keys contains `rm -rf /`
- **THEN** the request fails with `400 bad-request` and nothing is sent

#### Scenario: Input to an exited session

- **WHEN** input is sent to an exited session
- **THEN** the request fails with `409 session-not-running`

### Requirement: Exit, kill and revive

The system SHALL keep an exited pane (`remain-on-exit`) and record status `exited` with its exit code. Kill SHALL end the tmux session and record `killed`. Revive SHALL run the agent's resume argv in a new window of the same session, or in a new session when tmux no longer has it, and record `running`. Reviving a running session SHALL be refused. (ADR-044; PRD DW-010)

#### Scenario: The agent exits with a code

- **WHEN** the agent process exits with code 7
- **THEN** the session reads `exited` with `exitCode` 7

#### Scenario: Revive continues the conversation

- **WHEN** an exited Codex session is revived
- **THEN** `codex resume --last` runs in the same tmux session and the record reads `running`

#### Scenario: Revive of a running session

- **WHEN** a running session is revived
- **THEN** the request fails with `409 session-running`

### Requirement: Session waiting status

The system SHALL set a session's status to `waiting` when the screen shows the CLI is blocked on user input, and back to `running` when the screen changes away from the prompt. An idle shell prompt with no spinner is NOT waiting. Status changes SHALL be emitted on the global event stream as `session-waiting` and `session-running` events with the same shape as other session events. (ADR-044; PRD DW-024)

#### Scenario: Session enters waiting on permission prompt

- **WHEN** a running session's screen shows a permission prompt like "Do you want to continue? [Y/n]"
- **THEN** the session record reads `waiting` and a `session-waiting` event is emitted

#### Scenario: Session exits waiting when prompt clears

- **WHEN** a waiting session's screen changes to show output without a prompt
- **THEN** the session record reads `running` and a `session-running` event is emitted

#### Scenario: Idle shell prompt is not waiting

- **WHEN** a running session's screen shows only a shell prompt like `$ _` with no spinner
- **THEN** the session record remains `running` and no `session-waiting` event is emitted

#### Scenario: Status updates without a viewer

- **WHEN** sessions exist with status `running` or `waiting` and no subscriber views the screen (`screen()` is not called)
- **THEN** the watcher (controller-owned, every ~2s) captures each session's screen (ANSI-stripped) and updates its status between `running` and `waiting` as the screen changes, and from `running|waiting` to `exited` when the pane dies; status changes are emitted on the global event stream as `session-waiting`/`session-running`/`session-exited` events with the same shape as other session events
- **AND AFTER** the screen changes away from a prompt, the status returns to `running` (or stays `running` if it was already running)

### Requirement: Session worktrees and merge-back

The system SHALL create a session worktree at `<repo>-worktrees/<slug>` on branch `dw/<slug>`, slug `^[a-z0-9][a-z0-9-]{0,47}$`. Merge-back SHALL make a `--no-ff` merge commit into a chosen branch with plumbing only. It SHALL refuse a dirty worktree, a target checked out in any worktree, and a conflict, and SHALL name the paths. (ADR-044, ADR-028; PRD DW-014)

#### Scenario: Clean merge into a branch not checked out

- **WHEN** the committed session branch is merged into `release`, which no worktree has checked out
- **THEN** `release` points at a new two-parent merge commit containing the session's files

#### Scenario: Dirty worktree

- **WHEN** the session worktree has an uncommitted file `b.txt`
- **THEN** merge fails with `409 dirty` naming `b.txt`, and no ref moves

#### Scenario: Target checked out elsewhere

- **WHEN** the target branch is checked out in the repository
- **THEN** merge fails with `409 target-checked-out` naming that worktree path, and the branch is unchanged

#### Scenario: Conflict

- **WHEN** both branches changed `a.txt`
- **THEN** merge fails with `409 conflict` naming `a.txt`, and no ref moves

### Requirement: Antigravity trust for session worktrees

When DevWeft creates a session worktree for an `agy` session, it SHALL add the worktree path to Antigravity's `trustedWorkspaces` only if the project's main folder is already on it, keeping other keys and never creating the file. The user-only key `agyTrustSessionWorktrees` (default `true`) turns this off. A failure SHALL NOT stop the session. (Owner decision 2026-12-24; ADR-044)

#### Scenario: Project already trusted

- **WHEN** `/repos/app` is in `trustedWorkspaces` and an `agy` session is created with worktree `fix`
- **THEN** `/repos/app-worktrees/fix` is appended once, before the CLI starts, and no other key changes

#### Scenario: Project not trusted

- **WHEN** only a parent folder of the project is in `trustedWorkspaces`
- **THEN** the file is not changed and Antigravity asks for trust itself

#### Scenario: Unreadable settings

- **WHEN** the settings file is missing or is not valid JSON
- **THEN** nothing is created or rewritten and the session still starts

### Requirement: Session CLI and doctor

The system SHALL provide `devweft session list|new|attach|send|kill|revive` as a loopback client. `attach` SHALL hand the terminal to `tmux attach` for that exact session on the private socket. `devweft doctor` SHALL report a `sessions-tmux` row, `ok` with the tmux version or `warn` when tmux is missing. (ADR-044, ADR-020; PRD DW-003)

#### Scenario: Attach

- **WHEN** a person runs `devweft session attach dw-0123456789`
- **THEN** `tmux -L devweft-<hash> attach-session -t =dw-0123456789` runs with the terminal inherited

#### Scenario: Doctor without tmux

- **WHEN** tmux is not on PATH
- **THEN** doctor shows `sessions-tmux: warn` with install guidance
