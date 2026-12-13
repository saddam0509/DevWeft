## Decisions

- Deferral reuses `takePendingNotes` with the attempt id the MCP layer already uses for `task.notes`; task state is untouched, so a second `task_complete` with nothing pending completes (no loop).
- Notes remain owner data from an authenticated write principal, cleaned at write time.
- `promptNotes(store, taskId)` selects all notes plus the undelivered subset to mark after launch.
