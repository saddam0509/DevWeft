# Design: idle TUI performs no repaint

## Context

`TuiApp` (`packages/devweft/src/tui/app.ts`) keeps the model in one
`useState`. React re-renders whenever that state object or the `now` clock
state changes. With Ink incremental rendering off (R-V02), every commit lays
out the whole tree, and Ink writes the full frame when the output string
differs. Ink 8 already skips the write when the output is identical. What
still costs CPU is the React render and Ink layout on each commit.

## Decisions

1. **Bail out of state changes.** A model action that gets data equal to
   what it holds returns the same `TuiModelState` object, which React treats
   as "no change". The setters that run every poll do this: `setDashboard`
   (structural equality on its fields), `setDashboardUnavailable`,
   `setLastUpdate` (no change inside half the `just now` window) and
   `setMachine` (equality at the precision the RESOURCES rows print).
   `setTasks` and `setTasksForProject` already did this.
2. **The clock follows the frame.** The 1 s interval computes
   `frameRows(state, cols, rows, next)` and calls `setNow` only when the
   JSON of that frame differs from the painted frame, which is recorded at
   render time. This covers every time-derived label (clock, ages, elapsed)
   without listing them, and a label that is not shown cannot trigger a
   repaint. It costs one pure frame computation per second.
3. **Minute-resolution time text.** The header shows `HH:MM`. `LAST UPDATE`
   shows `just now` under 60 s. Labels with second resolution would make
   decision 2 repaint every second.
4. **Reduced motion is unchanged.** The ticker stays frozen when reduced
   motion is on.
5. **Incremental rendering stays off.** `runTuiCommand` is untouched, and
   `cli/tui-learn-pty.test.ts` passes.

## Ports and ADRs

ADR-020 (Ink 8 TUI). No port or dependency changes.

## Platform differences

None. The clock and model logic are platform-neutral. The PTY measuring
script reads `/proc` and runs only on Linux. It is evidence, not a test.

## Risks

- A gauge change of less than one percent can wait for the next visible
  change before its bar cell flips. This is recorded as a shortcut in
  `machineShown`.
- `LAST UPDATE` loses second resolution. A stalled refresh still shows its
  age from one minute on.

## Resolved questions

- Load average precision: decided by the lead architect (UI/UX pass mandate)
  as one decimal; the sampler interval is unchanged so real gauge changes
  still show within 2 s.
