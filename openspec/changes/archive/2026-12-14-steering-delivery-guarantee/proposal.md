## Why

R-K15 real-agent evidence (docs/research/evidence/steering-e2e-2026-12-14): a note posted while a worker ran was never delivered (S2: 15 tool calls, no `task.notes`, then `task_complete`), and a note delivered to a failed attempt was missing from the retry prompt (F2).

## What Changes

- `task_complete` defers while undelivered owner notes exist: delivers them in the tool result and records `completion-deferred`; the next call completes.
- The launch prompt tells the worker to call `task.notes` after major steps and before `task_complete`.
- Retry prompts carry every owner note, earlier-delivered ones labelled "(earlier)", capped at about 8000 characters (newest kept).

## Impact

Controller spec (R-H13 notes requirement); code in mcp, execution, controller, cli/serve.
