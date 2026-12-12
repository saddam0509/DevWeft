# Proposal: non-TTY `tui` degrades to a bounded one-shot plain-lines dump

## Why

E2E evidence `docs/research/evidence/app-e2e-2026-12-13/REPORT.md` (D4): in a real PTY the Ink TUI works (keyboard nav, Ctrl-C exit 0). Outside a TTY, `devweft tui [--project <id>]` streams raw event lines indefinitely (`timeout` had to kill both probes), despite `--help` promising it "degrades to plain lines when not a TTY". Scripts and CI cannot use it as a one-shot snapshot. The living `cli` spec lists `tui` among subcommands but names no non-TTY termination behaviour.

## What Changes

- When stdout is not a TTY, `devweft tui` SHALL print the bounded stored-event replay as plain lines (current line format, capped) and exit 0 without following live events — the same degradation `status --project` already applies to its replay.
- TTY behaviour unchanged (Ink UI, `q`/Ctrl-C quit).

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `cli`: "CLI subcommands" gains a non-TTY `tui` scenario.

## Out of scope

- New TUI flags/view modes; log streaming (`logs -f` remains the follow command).

## Traceability

- PRD: DW-003, DW-024. ADR: ADR-020.
- Evidence: `docs/research/evidence/app-e2e-2026-12-13/REPORT.md` §27.
- GitHub issue: none yet. Owner approval: none.
