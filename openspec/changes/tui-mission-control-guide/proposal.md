## Why

Owner review of the TUI against brand guide section 04 ("Mission control, not terminal clutter") found the live log printing raw OpenCode JSON and each task using three tree lines, which buries the list. Traces to MM-15 (master programme) and the existing `tui` capability. No backend or API change.

## What Changes

- Live log lines are rendered as one short tagged line per OpenCode event (`[tool] read src/a.ts`, `[agent] ...`, errors in the failed tone); bookkeeping events are dropped and unknown shapes fall back to the event type name.
- Task rows in the tree become one line (glyph, id, state word, title, age); a reason line shows only for the selected and failed/blocked/rejected/escalated rows.
- Not in this change: the three-pane guide layout (providers, resources, last update, NEXT ACTION, epoch header). It needs a dashboard epoch the TUI does not fetch and is left for a follow-up.

## Impact

Code: `packages/devweft/src/tui/` only. Spec: `tui` (one MODIFIED, two ADDED requirements).
