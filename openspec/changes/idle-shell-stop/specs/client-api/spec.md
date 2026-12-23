## ADDED Requirements

### Requirement: Idle plain shells stop by themselves
The live-session watcher SHALL stop a plain `shell` session only when its pane's foreground command is the shell itself and there has been no screen change, no input and no active screen stream for the idle period (default 60 minutes). It SHALL record a `session-idle-stopped` event. Agent CLI sessions and shells running a command SHALL never be stopped this way.

#### Scenario: Forgotten shell stops
- **WHEN** a shell session sits at its prompt with no output, input or viewer for 60 minutes
- **THEN** the session is killed and a `session-idle-stopped` event is recorded

#### Scenario: Busy shell and agent are kept
- **WHEN** a shell is running a command, or the session is an agent CLI, for longer than the idle period
- **THEN** the session keeps running

#### Scenario: Watched shell is kept
- **WHEN** someone is streaming the shell's screen in the web app
- **THEN** the shell is not stopped
