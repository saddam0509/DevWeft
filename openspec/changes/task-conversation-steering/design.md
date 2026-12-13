# Design

## Pull delivery

The controller cannot inject text into a running agent process; the only channel is the per-attempt MCP socket the worker calls. A note is therefore stored and delivered when the worker calls `task.notes` (or on the next attempt's prompt). Delivery state is derived: a note is delivered once a later `operator-note-delivered { noteId, attemptId }` event exists for the task. The UI copy states "Delivered when the worker next calls the controller".

## Storage

Notes are `operator-note { text, noteId }` events with the authenticated principal id as actor. Text is trimmed, 1-2000 characters, control characters other than newline stripped. Terminal tasks answer 409; unknown tasks 404.

## Threat notes

- Writes use `local` scope, so a read-only remote session is refused (403) and the existing Origin/CSRF gate applies unchanged.
- `task.notes` takes no task id; scope comes from the attempt's capability-bound identity, so another task's notes are unreachable.
- Notes are owner instructions, not secrets; all conversation output still passes the shared redactor.
- Worker text is labelled as owner instructions to follow unless they conflict with the contract or safety rules.
- The checkpoint tool stores progress in the checkpoints table without an event, so only the latest progress note appears in the conversation.
