## Why

ADR-020 chose an Ink 8 full-screen TUI with bounded live panes over the ADR-018 loopback SSE contract, keeping plain CLI commands (`logs -f`) first-class. The living `tui` spec (8 requirements, 12 scenarios) is unimplemented: `devweft tui` is an unknown command today. This change implements the spec's first slice — a `devweft tui` command (loopback client only, never the store) with bounded panes, keyboard-only operation, non-TTY degradation, resize handling, literal bracketed paste, `Last-Event-ID` resume with a visible connection status, inert untrusted text, and the admission/approval scope gate — as `packages/devweft/src/tui/**` plus the `cli/tui.ts` dispatch, with Ink 8.0.0 and React 19.3.1 (same pin as `packages/web`) exact-pinned MIT.

## Traceability

- PRD: DW-003 (terminal-first), DW-021 (accessibility), DW-022 (security), DW-024 (management UI / SSE resume).
- ADRs: ADR-020 (Ink 8 bounded TUI; measured ~34 KB/line for unbounded `<Static>`), ADR-018 (loopback HTTP/JSON + SSE, `admit()`, error envelope), ADR-017 (single writer — the TUI is a client, never opens the store), ADR-027 (scopes), ADR-028 (exact pins, licence gate), ADR-038 (amends ADR-020 distribution: Node 26 SEA; npm/Node 24 path kept).
- GitHub: #65.
- EXECUTION.md: scenario 8 (approval refusal reaches the user as the error envelope) — reflected in the `tui` "Admission and approval scope" requirement.
- Living specs: `tui` (implemented by this slice in part), `cli` (new `tui` subcommand), `client-api` (consumed unchanged).

## What Changes

- New `packages/devweft/src/tui/**` module: pure state logic (bounded line window, pane/focus/scroll model, keybinding mapping incl. bracketed-paste literal handling, status-derivation, approval gate) with `node:test` coverage, plus the Ink app (`createElement`, no JSX build step — Node 24 runs `.ts` directly) rendering a bounded events pane, a tasks pane, and a status bar (connection state + total received count + help line).
- New `devweft tui` command (`cli/tui.ts`, wired in `cli/index.ts`): connects via `LoopbackClient` (loopback-only, bearer token, version check on connect), follows `/v1/events` with `Last-Event-ID` resume, and either starts the Ink full-screen view (TTY stdin + stdout) or degrades to plain streaming lines (non-TTY or Ink init failure). Approval: shows the gate item and requires explicit confirmation before sending exactly one `POST /v1/tasks/<id>/approve-merge`; refusals render the error-envelope message. Exit codes follow the CLI contract (unreachable → 4, not admitted → 3).
- `packages/devweft/package.json` + `package-lock.json`: exact pins `ink 8.0.0`, `react 19.3.1` (MIT); `THIRD-PARTY-NOTICES.md` regenerated with the release renderer after `npm ci` + `web:build`.
- Living-spec scenarios are covered by named tests or explicit deferrals in `design.md` (PTY-level resize-in-PTY, Windows/macOS terminals, SEA packaging deferred).

## Out of Scope

- SEA (Node 26 single-executable) packaging of the TUI — ADR-020/ADR-038 packaging slice; the npm/Node 24 path is kept working here.
- Windows/macOS terminal verification, flicker-on-real-screens measurement, kitty keyboard protocol beyond Ink's built-in handling.
- New API endpoints or contract changes; the TUI consumes existing `client-api` routes only.
- A diff viewer in the approval confirmation (item identity + summary only, as in the CLI).

## Owner Approval

Granted under the owner's 2026-12-10 core rule (`docs/operations/OWNER-ACTIONS.md`): Ink 8 + React (same React pin as `packages/web`) exact-pinned, MIT, licences recorded in `design.md`, installed only into this worktree, no paid service.

## Capabilities

### Modified Capabilities

- `tui`: implements the bounded-pane, keyboard, degradation, resize, bracketed-paste, resume/status, inert-content and admission/approval requirements of the living spec in this slice.
- `cli`: ADDED `tui` to the subcommand list (one requirement text line); no other behaviour changes.
