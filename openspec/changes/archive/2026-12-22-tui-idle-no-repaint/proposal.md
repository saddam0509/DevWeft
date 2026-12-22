# Proposal: idle TUI performs no repaint

## Why

`devweft tui` left idle against a live `devweft serve` wrote about 14–15 KB/s
to the terminal and used about 12% of one CPU (160×44, measured under a real
PTY, see `docs/research/evidence/tui-idle-cpu-2026-12-22/`). This breaks the
"idle CPU under 5%" requirement in `openspec/specs/tui/spec.md` (motion
tokens) and "render only on state change" in `tui-rendering`. Ink
incremental rendering cannot be the fix, because it dropped the keystroke
frame that opens the palette on `:` under a real PTY (R-V02, commit 0c83fe2).
A throttled clock alone (R-V07) was rejected. Re-rendering has to stop at its
cause.

Causes found by tracing state changes and changed frame rows while idle:

1. A 1 s clock always set `now`. The header printed `HH:MM:SS`, so every
   second sent a full frame.
2. `LAST UPDATE` printed `Ns ago`, which changed every second. Each 5 s poll
   also reset it through `setLastUpdate`, which always made a new state.
3. `setDashboard` built new arrays on every poll, even when the data was
   equal, and `setDashboardUnavailable` always made a new state.
4. `setMachine` stored every 2 s sample, even when the change was below the
   precision the RESOURCES rows print.

## What Changes

- The clock samples once a second but only advances `now` when the frame it
  would paint differs from the painted frame. Time text therefore repaints
  only as often as it visibly changes, and labels that are not shown never
  repaint.
- The header clock prints `HH:MM`. `LAST UPDATE` reads `just now` for the
  first minute, then `Nm ago` as before. A refresh inside half that window
  keeps the state object.
- `setDashboard`, `setDashboardUnavailable` and `setMachine` return the same
  state object when the polled data is structurally equal. For the machine
  sample, "equal" means equal at display precision.
- Ink incremental rendering stays off, and the palette, keystroke handling,
  live updates and reduced motion are unchanged.

## Impact

- Code: `packages/devweft/src/tui/model.ts`, `packages/devweft/src/tui/app.ts`.
- Tests: new `packages/devweft/src/tui/idle-repaint.test.ts`. The
  `LAST UPDATE` assertions in `model.test.ts` now expect `just now`.
  `conversation.test.ts` no longer depends on a per-second full repaint.
- Measured idle at 160×44 (same host, back to back): 14–15 KB/s and 12% CPU
  before, 3.4–3.9 KB/s and 3.8–4.8% CPU after. What remains is real
  RESOURCES gauge changes: the 1-minute load average, printed to 2 decimals,
  moves on almost every 2 s sample. With the sampler disabled for
  diagnosis, the idle TUI wrote 0 B/s at 0.35% CPU.

## Out of scope

- Enabling Ink incremental rendering.
- Changing the 2 s machine sampling cadence or the load-average precision
  (owner/UX choice; recorded as a follow-up option).
- Stale-closure handling of keys typed faster than a render, which predates
  this change.

## Traceability

- PRD: DW-003, DW-024.
- ADRs: ADR-020 (Ink TUI), ADR-036 (OpenSpec).
- GitHub issue: none yet (R-V07 review follow-up).
- EXECUTION.md scenarios: TUI motion/idle CPU (tui spec "Motion tokens and event-driven redraw").

## Owner approval

None required: no new dependency, spend, install or ADR change.
