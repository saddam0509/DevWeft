# Idle shell auto-stop

## Why
Owner 2026-12-24: a plain shell opened for one git command stayed open for hours and showed up as live work. Forgotten terminals should stop by themselves.

## What Changes
- The session watcher stops a plain `shell` session that sits at its own prompt (tmux `pane_current_command` is a shell), with no screen change, no input and no one streaming it, for 60 minutes; it records `session-idle-stopped`. Agent CLI sessions and shells running a command are never stopped.
- The shell session page says so.

## Impact
packages/devweft/src/sessions/{index.ts,host.ts} (+tests), packages/web/src/session-terminal.tsx. ADR-044 (live sessions).
