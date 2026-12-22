# Tasks

## 1. Measure

- [x] 1.1 Add `docs/research/evidence/tui-idle-cpu-2026-12-22/measure.py`, which runs a real PTY against a real `serve` and records idle bytes/s and CPU from `/proc/<pid>/stat`. Record the baseline in its README.
- [x] 1.2 Trace idle state changes and changed frame rows with temporary instrumentation in `tui/app.ts`, then remove it.

## 2. Fix at the cause (`packages/devweft/src/tui/model.ts`, `packages/devweft/src/tui/app.ts`)

- [x] 2.1 Make `setDashboard` and `setDashboardUnavailable` return the same state for equal data.
- [x] 2.2 Make `setMachine` return the same state when the sample is equal at display precision (`machineShown`).
- [x] 2.3 Make `setLastUpdate` keep the state inside half the `just now` window; `lastUpdateLabel` reads `just now` under 60 s.
- [x] 2.4 Make the header clock `HH:MM`.
- [x] 2.5 Make the clock tick advance `now` only when the frame it would paint differs from the painted frame. Reduced motion keeps the ticker frozen, and incremental rendering stays off.

## 3. Tests

- [x] 3.1 Add `packages/devweft/src/tui/idle-repaint.test.ts`: 0 state changes and an unchanged frame over 10 idle ticks; real changes still update; minute-resolution time text. Verified to fail before the fix and pass after.
- [x] 3.2 Change `model.test.ts` to expect `just now`, and stop `conversation.test.ts` from depending on a per-second full repaint.
- [x] 3.3 Run `npm run -s typecheck`, `node scripts/check-boundaries.ts`, the TUI suites, and `cli/tui-learn-pty.test.ts` three times.
- [x] 3.4 Re-measure under the PTY and record before and after in the README.

## 4. Close

- [x] 4.1 `openspec validate tui-idle-no-repaint --strict`
- [x] 4.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (lead architect, on integration)
