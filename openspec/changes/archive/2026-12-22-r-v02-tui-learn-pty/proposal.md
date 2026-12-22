# Proposal: r-v02-tui-learn-pty

## Why

The real-PTY regression test `tui-learn-pty.test.ts` fails on its first step (`open-palette`): sending `:` under a real PTY does not open the command palette — the `palette:` header never appears on screen and the TUI frame keeps showing `Enter a command, or focus a session…`. The TUI frame itself renders (status bar, panes, footer hint `: palette` all present), so Ink initialises and the PTY path works; only the `:` → palette-open transition does not become visible under a real PTY.

Other real-PTY TUI behaviour (frame render, quit `q`, resize, status bar) works, which isolates the fault to the palette-open keypress/render path rather than PTY startup generally.

## What changes

- Root-cause why `:` does not open the palette under a real PTY (PTY driver / python helper / TERM/size env / TUI startup crash / controller reachability / incremental-repaint change 3721130 / request-storm coalescer a8e8023).
- Fix where the fault lives (smallest change; Node built-ins only + existing python3 PTY helper; no new packages).
- One MODIFIED/ADDED delta spec in `openspec/specs/tui` capturing the palette-open behaviour under a real PTY.

## Not included

- Any change to the test itself (do not skip or loosen `tui-learn-pty.test.ts`).
- New dependencies, network beyond loopback, credentials, or paid services.
- Commits, pushes, archive, or edits to status/ADR/handover files.

## Traceability

ADR-036 (OpenSpec workflow), ADR-039 (development operations), ADR-020 (Ink 8 TUI), MASTER-PROGRAMME MM-15. GitHub issue: none yet. EXECUTION.md scenarios: real-PTY TUI palette open.
