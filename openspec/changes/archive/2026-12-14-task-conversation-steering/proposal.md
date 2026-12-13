# Proposal

## Why

Brand guide section 05 ("Task-scoped conversation") and the master mandate (MM) call for a conversation on the task sheet where the owner can steer the selected agent, backed by actual controller evidence. Workers can only talk to the controller through their per-attempt MCP socket, so steering must be pull-based and the UI must say so honestly.

## What Changes

- `POST /v1/tasks/:id/notes` (local scope, same Origin/CSRF admission as other UI writes) stores an owner note as an `operator-note` event.
- `GET /v1/tasks/:id/conversation` (read scope) merges notes, the latest checkpoint progress and lifecycle transitions through the redactor.
- Worker MCP tool `task.notes` returns the attempt's own undelivered notes and records `operator-note-delivered`; `checkpoint` results gain `pendingNotes`.
- `buildTaskPrompt` accepts owner notes for the next attempt's prompt.
- The task sheet gains a Conversation section and a "Steer this task" composer.

Out of scope: pushing into a running agent process, editing or deleting notes, per-checkpoint history.

## Capabilities

### Modified Capabilities
- `web-ui`: conversation section and composer on the task sheet.
- `controller`: worker-facing `task.notes` tool and note storage.

## Impact

`packages/devweft/src/{api,mcp,controller,execution,store}`, `packages/web/src`. No new dependency. Wiring `buildTaskPrompt` notes in `cli/serve.ts` is a follow-up owned by the CLI worker.
