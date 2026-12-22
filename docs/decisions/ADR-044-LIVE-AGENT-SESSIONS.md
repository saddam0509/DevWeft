# ADR-044: Live agent sessions on a private tmux server

Status: **Accepted**, 2026-12-23. The lead architect accepted it under the owner's directions given that day:
- "all CLIs (claude, codex, cursor, antigravity, opencode) may run as workers and architects";
- "MIT/Apache UI libraries allowed";
- DevWeft must replace Agent Manager.

It extends ADR-018 (loopback API, SSE), ADR-020 (Ink TUI), ADR-022 (sandbox levels) and ADR-039 (development operations).

## Context

The hostile review of 2026-12-23 ([PARITY-REVIEW](../research/evidence/critical-review-2026-12-23/PARITY-REVIEW.md)) verified these gaps in code:
- **Agent output is discarded.** `cli/serve.ts` uses stdout only to track activity and detect stop signals.
- **The API has no sessions.** There is no session, terminal or input route.
- **Discovered Claude, Codex and Cursor rows cannot launch.** Their command is stored as `~/...`, the argv is the prompt alone, and dispatch never selects them.

The owner develops daily with live agent sessions in Agent Manager, and wants to do that work in DevWeft instead.

## Decision

1. **Sessions run on a private tmux server.** A DevWeft session is one tmux session on `tmux -L devweft-<home-hash>`, started in a project worktree.
   - The CLIs run interactively with their own UI, as they do in Agent Manager.
   - tmux does the terminal emulation, scrollback and persistence across controller restarts.
   - DevWeft writes no PTY manager.
2. **One port, `SessionHost`** (`packages/devweft/src/sessions/`), with the operations create, list, capture, send text/keys, resize, kill and revive.
   - The tmux adapter is the only implementation for Linux and macOS.
   - Windows reports `sessions-unavailable` with a clear message, per ADR-023. WSL works through the Linux path.
3. **The API.** Routes under `/v1/sessions`:
   - list, create, get, `screen` (an ANSI capture), `input`, `resize`, `kill`, `revive`;
   - an SSE stream `/v1/sessions/:id/stream` that pushes screen frames on change (poll capture at about 250 ms, send only when the frame changed).
   - Input is literal text or named keys and is bearer-token scoped like every write route.
4. **The web terminal uses `@xterm/xterm` (MIT).** It renders the frames and sends keystrokes. This is the only new web dependency the ADR needs.
5. **TUI attach.** The TUI shows a live preview pane from `capture`. Enter suspends Ink and runs `tmux -L … attach -t <session>`; the detach key (`Ctrl-b d`) returns to the TUI.
6. **Real CLI adapters.** Each CLI has two shapes, interactive (for sessions) and headless (for queued tasks), resolved to absolute paths, `~` expanded:
   - `claude`: `--model`; headless `-p --output-format stream-json`; resume `--resume <id>`.
   - `codex`: headless `exec`; resume `resume --last`.
   - `cursor-agent`: headless `-p`.
   - `agy`: `--prompt-interactive`; headless `-p`; resume `--conversation`.
   - `opencode`: headless `run --standalone`.
   
   Every spawn can name its CLI, model and effort. Free routes stay the default; a paid CLI runs only when the person picks it (ADR-021).
7. **Sandbox.** Interactive sessions run at the host level (L0) in a DevWeft worktree, shown as "unsandboxed" on every surface. That is the same trust Agent Manager has. Headless queued tasks keep today's sandbox levels.
8. **Worktrees** live beside the repository, at `<repo>-worktrees/<name>` on branch `dw/<name>`. Merge-back to a chosen branch runs from the UI and refuses when the tree is dirty or the merge conflicts.

## Alternatives

- **node-pty plus our own scrollback.** Rejected: a native dependency, Windows build pain, and no persistence across restarts.
- **Keep headless only.** Rejected: the owner cannot watch, answer or steer agents, which is the reason for the product.
- **Depend on Agent Manager.** Rejected: the goal is to replace it.

## Consequences

- Interactive sessions are unsandboxed by design. The label must be visible, and the choice is the person's.
- tmux becomes a runtime prerequisite for sessions. `devweft doctor` checks for it.
- Web and TUI show the same tmux session, so they stay in sync by construction.

## Reversal

A new ADR can replace the tmux adapter behind `SessionHost`. API and UI contracts stay.
