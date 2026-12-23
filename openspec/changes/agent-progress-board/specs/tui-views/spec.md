## ADDED Requirements

### Requirement: TUI progress view
The TUI workspace SHALL offer a Progress view (key `4`) listing, for the scoped project, each agent at work: agent/model, task, state, elapsed time and latest activity line, refreshed from controller events. Enter SHALL open the task or attach to the session. (PRD DW-003; ADR-044)

#### Scenario: Running worker listed
- **WHEN** a task is running under `omniroute/coding-free-fallback` and the person presses `4`
- **THEN** the Progress view lists that model, the task title, `running` and its latest activity

### Requirement: Brand canvas and readable chat colours
On colour terminals the TUI workspace SHALL paint the brand canvas (navy-black) with blue accents, and the chat pane SHALL render the person, the agent, tool calls, file edits and diff lines in distinct colours; NO_COLOR SHALL emit no colour. (ADR-020; DW-021)

#### Scenario: Truecolor dark theme
- **WHEN** the TUI starts on a truecolor dark terminal
- **THEN** the frame background is the brand canvas and focused borders use the blue accent

#### Scenario: Tool call in chat
- **WHEN** a transcript line records a tool call
- **THEN** it renders in the tool colour with its tool name, distinct from agent prose
