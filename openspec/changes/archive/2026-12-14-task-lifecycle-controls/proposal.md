# Proposal: task-lifecycle-controls

## Why

The owner cannot stop, hold, re-run, correct or edit work. Today
`POST /v1/tasks/:id/commands` accepts only `review`, `resume`,
`egm-review`, `checkout` and `integrate` (`cli/serve.ts`); there is no
way to cancel a run, pause it, hold or release a task, retry a failed
one, request changes on a review, edit a mistaken draft, or delete a
draft. DW-024 requires pause/resume and control over the work the
controller runs.

## What Changes

- New terminal task status `cancelled`, with owner commands
  `cancel`, `hold`, `release-hold`, `pause`, `retry`,
  `request-changes`, `edit` and `delete` on the existing local-scope
  task command route. Each command appends an audit event and is
  refused with a 409 envelope naming the current state when it does
  not apply.
- Cancelling or pausing a leased/running task stops the live attempt
  through the dispatcher (`ExecutionBackend.stop`) and releases the
  lease before the state change lands; the checkout and branch are
  kept. Dependents of a cancelled task become `blocked`.
- `retry` and `request-changes` create linked follow-up tasks
  (`<old>-r<N>`, attempts reset, original dependencies kept); the
  original task stays terminal for audit. A `retry_of` column
  (migration 16) records the link durably.
- The task sheet gains an actions bar and the Tasks table a row
  overflow menu, both driven by one pure `taskActions(status, scope)`
  helper; Approvals gains a note-required "Request changes" action.
  `cancelled` renders as "x Cancelled" (failed tone); owner-held
  blocked tasks render as "! On hold".

## Traceability

- PRD: DW-009 (task contract), DW-010 (lifecycle control), DW-022
  (single error envelope/admission), DW-024 (pause/resume and
  control).
- ADRs: ADR-017 (store), ADR-018 (API), ADR-019 (web).
- GitHub issue: none yet (recorded by the architect).

## Capabilities

- `task-lifecycle` MODIFIED: the declared state table and refusal
  behaviour gain `cancelled` and the owner-command edges.
- `controller` MODIFIED: the controller port gains the owner-command
  surface and the dependency-blocked-on-cancel behaviour.
- `client-api` ADDED: the eight task commands on
  `POST /v1/tasks/:id/commands`, their envelopes and audit events.
- `web-ui` ADDED: the sheet actions bar, the row overflow menu and
  the Approvals request-changes action.
