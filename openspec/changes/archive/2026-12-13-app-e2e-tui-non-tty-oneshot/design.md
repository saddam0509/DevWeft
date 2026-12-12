# Design: non-TTY tui one-shot

## Context

`devweft tui` help (`packages/devweft/src/cli/index.ts`) promises plain-lines degradation off-TTY. Observed: raw event lines stream forever (evidence REPORT §27). The TTY path is Ink (`packages/devweft/src/tui/`). `status --project` already implements bounded-replay-then-exit (see living `cli` spec scenarios) — reuse that shape.

## Approach

- In the tui command entry: if `!process.stdout.isTTY`, run the plain-lines path: fetch the bounded stored-event replay (same client call the status replay uses), print existing line format, exit 0. No EventSource follow.
- TTY path untouched.

## Tests

- Unit: inject non-TTY stdout fake; assert bounded output + exit 0 without a live follow subscription.
- Manual: `devweft tui --project e2eproj > out.txt` terminates; PTY run still interactive (replay `tui-pty.py`).

## Platforms

No differences. No ADR conflict (ADR-020 terminal-first; degradation is the documented promise).
