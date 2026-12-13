# Design

F1: no state change. Both the CLI and the UI read task rows through the same controller API; the only gap is the scheduler tick (1 s). A pure `humanTaskStatus` in `cli/render.ts` relabels `draft` for human output only.

F5: pure `taskNextAction(status)` beside `nextActionLine` in `tui/model.ts`, used by the detail column.

F7: `headerRow` keeps count groups as units and drops done, review, running in that order; failed is never dropped.
