# Design: acceptance-gate-gaps

## Unreported exits
- In the dispatcher's exit handler (`cli/serve.ts`), when `commitsAhead` is true, an acceptance seam exists, the task is still `running` and this attempt still holds the lease, run the seam before `applyAttemptExit`.
- `passed` or `none`: unchanged path to review.
- Non-final failure: append an `operator-note` with the failure report, cut to `NOTE_MAX_CHARS`, and apply the exit without `commitsAhead`, so the task becomes `retryable` and the next attempt gets the report. The failure counts toward the same limit of three.
- Final failure: `blockTask(..., 'checks-failed')`, then release the lease.
- If the seam throws, treat the exit as worker loss. Unchecked work never reaches review.
- Keep the lease alive while checks run: the attempt leaves the `live` map at exit, and the default lease lasts 60 seconds. Renew it on a timer, or keep the record renewable, without exposing it to stall detection. After the checks, re-check the lease, status and `ownerStopped`.
- The existing requirement on unreported work stays true for projects without confirmed checks; this adds a condition on top of it.

## Agent and model per run
- Migration 39 adds nullable `agent` and `model` columns to `task_runs` (ADR-017).
- The dispatcher wraps its seam per attempt and passes the launched model and agent. The model is the task's chosen model, else the dispatched candidate `provider/model`, which reflects the coder chain and architect plan. When the CLI definition has `candidateModel: false` and no model was chosen, the model is unknown.
- The report groups each task by the model of its first run, falling back to the task's chosen model, then `unknown`.
- `GET /v1/tasks/:id/runs` includes `agent` and `model`.

## Platforms
No platform differences. No ADR conflict.
