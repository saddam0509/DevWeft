## Decisions
- A refused duplicate nudge sends nothing, so counting it as a revive would exhaust the two-recovery budget without any recovery.
- Finished/idle holders: OpenCode can stop after a failed compaction switch without an "errored" status; the same 10-minute nudge, one-hour cap applies. Search depth 30 lines for errored, 12 for finished/idle, over output lines only (blank, `┃` prompt-box and `╹` lines removed) so prompt padding cannot hide the error.
- Recipe apply reloads config before computing the runner union; an external `config unset` would otherwise make the union look unchanged and skip the write.
