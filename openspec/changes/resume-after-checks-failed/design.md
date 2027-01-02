# Design: resume-after-checks-failed

## Decisions
- **Reuse `resume`.** `POST /v1/tasks/:id/commands` with `command: resume` already takes the `blocked → ready` edge. The CLI (`devweft task resume <id>`) and the TUI Command Center (`s`) already send it, so one handler in `cli/serve.ts` covers every surface. Other block reasons keep today's behaviour. The route keeps its `operate` scope (ADR-018, ADR-046).
- **Stop the old worker first.** `blockTask` leaves the lease in place, and `applyAttemptExit` does not release it for a blocked task. `acquireLease` refuses while a lease is live, and `task.notes` does not check the fence, so a lingering worker could take the new note. The handler calls `stopLiveAttempt(taskId, 'operator-stop')`, then the controller releases any remaining lease in the same transaction as the transition (ADR-017).
- **One transaction.** A new controller method `resumeAfterChecks(taskId, actor, note?)` re-reads the status and latest block reason, releases the lease, moves the task to `ready` with reason `checks-resumed`, and appends the note. A second concurrent request is refused with 409.
- **Reset by counting.** `acceptanceSeam` in `cli/serve.ts` counts failed `checks-run` events only after the latest `checks-resumed` transition. No migration, and `task_runs` history and the model report are unchanged.
- **Tell the next worker.** The note is an ordinary `operator-note`, delivered through `promptNotes`. It names the failed checks and their outcomes from the latest run record, then the person's note, then as much of the redacted tail as fits in `NOTE_MAX_CHARS` (2000). The person's note is capped at 1000 characters so the failure summary always fits.
- **Keep the work.** The checkout port already reuses an existing clone on the task branch (ADR-022).
- **Web.** `taskActions` takes the block reason. For `checks-failed` it offers Resume task in place of Release hold. The task page banner adds Edit checks, which opens Settings at the Automatic checks card. The existing spec scenario is modified to use the Resume task label, because Retry already means creating a follow-up task.
- **TUI.** The Command Center `s` key already resumes blocked tasks. The older action list in `tui/model.ts` gets the same swap as the web UI if it has the block reason; otherwise the TUI client carries `blockedReason` through.

## Platforms
No platform-specific behaviour. Stopping a worker uses the existing stop seam on Linux, macOS and Windows (ADR-023).

## Risks
- A resumed task that has used its worker-loss attempts fails on the next lost worker. This matches Redo on latest and is left as is.
- If event retention prunes the resume transition, older failures are older still and are pruned with it.
- No ADR conflict found.
