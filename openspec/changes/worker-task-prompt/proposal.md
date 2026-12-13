## Why

A four-agent concurrent real run (2026-12-13, free route) showed that no agent did its task. Each was asked to create a new file with specific behaviour (`divide.js`, `power.js`, `maxof.js`, `reverse.js`). Each edited `math.js` with an invented variant instead.

The trace showed why:
- The agent's whole prompt was "Work on task <id>".
- No DevWeft MCP tool returns the objective; the agent's knowledge search came back empty and its question went unanswered.
- So agents guessed from branch names and earlier commits.
- The earlier single-agent passes (`mult-1`, `sub-1`) were lucky guesses from task ids, so the Gate C claim based on them was wrong.

## What Changes

- `serve` passes each attempt a prompt built from its task contract: id and branch, title, objective, acceptance criteria, scope in/out, expected tests, source requirement (empty fields omitted). It ends with the completion step: call `task_complete` after committing, do not change files outside the task, do not push.
- Prompts longer than 64 KiB are cut with a marker, because the prompt travels as a single command-line argument.

## Impact

- `execution/index.ts` (`buildTaskPrompt`), `cli/serve.ts`; tests in `supervision-dispatch.test.ts` (failed before the fix: empty prompt) and `execution.test.ts`.
- Register R-C02 (new, P0); Gate C reopened until a concurrent real re-run follows the contracts.
