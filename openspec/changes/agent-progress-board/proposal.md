# Agent progress board and design pass

## Why
Owner design review (2026-12-23, after the Chrome + TUI end-to-end run): the web Overview is cluttered with empty widgets, the task detail view and tabs look unfinished, the TUI lost its blue-on-black identity, its chat pane is hard to read, and neither surface shows which agent is doing what in a project. DevWeft must replace Agent Manager, whose core screen is exactly that view (PRD DW-003, DW-021; ADR-020 brand, ADR-044 live sessions).

## What Changes
- Web Overview becomes project-first: header, four colour-coded state tiles, an **agent progress board** (one card per agent at work: agent/model, task, state, elapsed, latest activity), a needs-attention list and recent activity. Widgets with no data are hidden, never shown as `—` placeholders.
- Web task detail: clear header (title, state, change, agent/model), underlined tab bar with counts, no stray focus outline.
- Web palette: same blue primary, more colour in state accents (tiles, chips, card edges).
- TUI workspace: paints the brand canvas (`#090E1C` navy-black) with blue accents again; the chat pane colours speakers, tool calls, file edits and diffs distinctly (in the style of Antigravity / OpenCode); a **Progress** view (key `4`) lists agents at work per project.
- No API change: the board reads `GET /v1/dashboard` (`agents`), `GET /v1/tasks`, `GET /v1/sessions` and the task transcript tail.

## Impact
- Specs: web-ui (ADDED board, MODIFIED overview), tui-views (ADDED progress view, chat colours).
- Code: packages/web/src (dashboard-view, workstream-view, task-page, styles), packages/devweft/src/tui/workspace (theme, render, layout, app).
- GitHub issue: design review 2026-12-23 (to file).
