## Why

The owner cannot use `devweft tui` as a daily driver: no new or open project, no chat, no diff, no working mouse, clumsy layout ("make a clean, colourful interface"). The hostile review (`docs/research/evidence/critical-review-2026-12-23/TUI-REVIEW.md`, TUI-01…TUI-48) confirmed nine blockers and twenty majors. The owner chose a lazygit/k9s style: list panels on the left, a tabbed detail on the right, a key-hint bar, and full mouse support.

## What Changes

- New default interactive view, the **workspace**: header (project scope, live connection, scoped counts), left column of stacked panels `[1] Projects`, `[2] Sessions`, `[3] Tasks`, right detail with tabs `Terminal`, `Chat`, `Diff`, `Logs`, `Info`, and a footer of context key hints generated from the keymap.
- Floating overlays (palette, help, forms, confirm) painted over the layout, never in-flow.
- Journeys: new project (create), open/register an existing repo (path completion, detected branch, confirm), switch project (scopes every panel, count and event), new task form (title, objective, acceptance, spec change, agent CLI and model), start / cancel / retry / hold / delete, review with a diff viewer (file list, hunks, line numbers, colour), approve / request changes with a comment, steer note, chat from the conversation and the transcript, live agent sessions (list, preview, attach, new, send, kill, revive).
- Conversation wire contract fixed (`rows`, not `entries`) with one shared type and a contract test against the real route (TUI-01).
- One keymap drives keys, footer, help and palette; j/k walk display order and the viewport follows.
- Mouse: click focuses the panel and selects the row under the pointer by row index; tabs, footer chips, palette items, form fields and buttons are clickable; wheel scrolls the pane under the pointer; double-click opens or attaches; click outside a modal closes it.
- Colour: roles from `brand.tokens.json` with hand-picked 256- and 16-colour tables; visible borders in tmux/SSH; bright focused border; full-width selection bar; light and high-contrast themes keep status colour.
- The previous mission-control dashboard stays available with `devweft tui --classic` (learn, packs, companions, ideation, files, providers views).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tui`: workspace default view, journeys, sessions, conversation contract, classic fallback.
- `tui-keymap`: workspace keymap with one meaning per key per panel, generated footer/help/palette.
- `tui-layout`: lazygit layout and responsive breakpoints for the workspace.
- `tui-rendering`: palette depth tables, visible borders, focus and selection rendering.

## Impact

- Code: `packages/devweft/src/tui/workspace/*` (new), `packages/devweft/src/tui/conversation.ts`, `packages/devweft/src/tui/index.ts`, `packages/devweft/src/cli/tui.ts`, `packages/devweft/src/api/types.ts` (shared conversation contract type), tests.
- Sessions and transcript routes (`/v1/sessions*`, `/v1/tasks/:id/transcript`, `/v1/agents/clis`) are built on `task/live-agent-sessions` (ADR-044). The workspace codes a typed client against them and shows a clear message on 404/501 until they are integrated.
- No new dependency. No API change on this branch.

## Traceability

- PRD: DW-003 (terminal UI), DW-009 (projects), DW-015 (onboarding), DW-021 (brand/UX), DW-026 (usability).
- ADRs: ADR-020 (Ink TUI), ADR-018 (loopback API/SSE), ADR-023 (cross-platform), ADR-036 (OpenSpec), ADR-044 (live agent sessions).
- GitHub issue: none yet.
- EXECUTION.md scenarios: TUI interactive view, review and approve from the terminal.
- Review findings: TUI-01…TUI-48.

## Out of scope

- Server changes (sessions/transcript routes live on `task/live-agent-sessions`).
- In-TUI Settings/Providers forms (TUI-22) and the ideation composer (TUI-23); they stay in `--classic` and the Web UI.
- Inline per-line diff comments; one comment per request-changes.
- Pane resizing by drag; right-click menus.

## Owner approval

None required: no new dependency, spend, install or protected setting.
