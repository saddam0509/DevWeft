## ADDED Requirements

### Requirement: Workspace is the default interactive view

An interactive `devweft tui` SHALL open the workspace: a header, a left column of Projects, Sessions and Tasks panels, a tabbed detail (Terminal, Chat, Diff, Logs, Info) and a key-hint footer. `--classic` SHALL open the previous dashboard, and requirements naming views 1–7, the KPI strip or Mission Control SHALL apply to that dashboard only. (DW-003, DW-026; ADR-020)

#### Scenario: Default and classic

- **WHEN** the person runs `devweft tui` and later `devweft tui --classic` in a terminal
- **THEN** the first shows the three panels and five tabs, and the second shows the classic dashboard

### Requirement: Project scope filters everything

Choosing a project SHALL scope the Tasks and Sessions panels, the header counts and the Logs tab to that project. "All projects" SHALL be an explicit first row, and the header SHALL show a branch only when one project is in scope. (DW-009; ADR-020)

#### Scenario: Switch project

- **WHEN** two projects have tasks and the person selects the second in the Projects panel
- **THEN** only its tasks are listed, and the header counts equal the counts of the listed tasks

### Requirement: Create or open a project from the TUI

The Projects panel SHALL offer `n` new project (name and folder; the folder is created with a first commit) and `o` open repository (path input with completion, detected git branch, editable id, and a confirm step), both sending `POST /v1/projects`. Refusals SHALL be shown verbatim and the form SHALL stay open. (DW-009, DW-015; ADR-018)

#### Scenario: Open an existing repository

- **WHEN** the person presses `o`, types a repository path, accepts a completion with Tab and confirms
- **THEN** the project is registered with the detected branch, listed, and selected

#### Scenario: Refused registration

- **WHEN** the controller refuses the registration
- **THEN** the form stays open and shows the refusal message

### Requirement: Create and run tasks from the TUI

`n` in the Tasks panel SHALL open a form with visible, Tab-ordered fields: title, objective, acceptance, spec change, agent CLI and model (from `GET /v1/agents/clis`, else the agent registry). Drafts SHALL be labelled `draft`, not queued. `s` SHALL mark the selected draft ready; `c`, `R`, `H` and `D` SHALL cancel, retry, hold or release, and delete, each confirming with the task id. (DW-003; ADR-018, ADR-044)

#### Scenario: Create then start

- **WHEN** the person fills the title, submits, and presses `s` on the new draft row
- **THEN** the task is created, selected, shown as `draft`, and after confirmation becomes `ready`

#### Scenario: Action not valid for the status

- **WHEN** the person presses `a` on a task that is not awaiting review
- **THEN** nothing is sent and a message names the task and its status

### Requirement: Review with a diff viewer

The Diff tab SHALL show the selected task's changed files with added/removed counts, and the selected file's hunks with header, old and new line numbers and coloured added/removed lines. `a` SHALL approve and `x` SHALL request changes with a comment, both on the highlighted task only. (DW-003; ADR-018)

#### Scenario: Request changes

- **WHEN** the cursor is on an awaiting-review task and the person presses `x`, types a comment and submits
- **THEN** `request-changes` with that note is sent for that task id

#### Scenario: No diff recorded

- **WHEN** the task has no diff
- **THEN** the tab says no diff is recorded for that task id

### Requirement: Conversation contract is shared

The TUI SHALL read the task conversation from the `rows` field of `GET /v1/tasks/:id/conversation`, using one contract type shared with the API, and a test SHALL fail when the route and the parser disagree. The Chat tab SHALL also show transcript turns from `GET /v1/tasks/:id/transcript` when that route answers. (DW-003; ADR-018)

#### Scenario: Real route parses

- **WHEN** the API conversation route answers for a task with a note and a transition
- **THEN** the TUI parser returns both entries

#### Scenario: Transcript route missing

- **WHEN** the transcript route answers 404 or 501
- **THEN** the Chat tab shows the conversation and one line saying the transcript is not available on this controller

### Requirement: Live agent sessions in the TUI

The Sessions panel SHALL list `GET /v1/sessions`; the Terminal tab SHALL preview the selected session's screen; Enter SHALL suspend the TUI and attach to the session's tmux session on DevWeft's private server, restoring the TUI on detach; `n`, `s`, `x` and `v` SHALL create, send a line to, kill (confirmed) and revive a session. A 404 or 501 SHALL show "sessions are not available on this controller". (ADR-044)

#### Scenario: Sessions unavailable

- **WHEN** `GET /v1/sessions` answers 501
- **THEN** the Sessions panel shows the unavailable message and the other panels keep working

### Requirement: Steering says whether an agent will read it

A steer note SHALL be sent only for a task with a live attempt; otherwise the TUI SHALL say no agent is running the task and offer to start it. (DW-003; ADR-018)

#### Scenario: Steer a draft

- **WHEN** the person presses `m` on a draft task
- **THEN** no note is sent and the message says no agent is running the task
