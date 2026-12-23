# Web session terminal

## Why
The web Agents → Sessions tab still says "Live sessions are not available yet" although the sessions API (live-agent-sessions, ADR-044) is live. People cannot watch or answer an agent from the browser, and Overview session cards are dead ends. Found in the owner-requested recheck on 2026-12-23 (PRD DW-003, DW-024).

## What Changes
- Sessions tab: list the project's sessions (agent, model, status with waiting highlighted, age) with New session, Kill and Revive.
- Session view: a real terminal (`@xterm/xterm`, MIT, owner-approved UI library class 2026-12-23) fed by `GET /v1/sessions/:id/stream` frames; keystrokes go to `POST /v1/sessions/:id/input`; resize follows the panel via `POST /v1/sessions/:id/resize`.
- Overview session cards open the session view.
- Technology register row for `@xterm/xterm` and `@xterm/addon-fit`.

## Impact
- web-ui spec (ADDED). Code: packages/web/src/session-terminal.tsx, main.tsx routing, progress-board link, styles; package.json; docs/technology-register.
