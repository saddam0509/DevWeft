# Design: task-lifecycle-controls

Binding inputs: the architect's design decisions in task f7d3b67e
(state table, command semantics, authorisation, UI shape). This
document settles the remaining details against the verified source.

## 1. State machine (`controller/controller.ts`, `controller/types.ts`)

- `TaskStatus` gains `'cancelled'`. `ALLOWED` gains:
  - `draft` → `ready`, `cancelled`
  - `ready` → `leased`, `blocked`, `cancelled`
  - `blocked` → `ready`, `cancelled`
  - `checkpointed` → `ready`, `cancelled`
  - `retryable` → `leased`, `failed`, `cancelled`
  - `leased` → `running`, `ready`, `cancelled`
  - `running` → `awaiting-review`, `blocked`, `checkpointed`,
    `retryable`, `ready`, `cancelled`
  - `cancelled` → `[]` (terminal)
- `SATISFIED` is unchanged (`cancelled` never satisfies a
  dependency).
- `transient` statuses for the classifier: `classify.ts` `TERMINAL`
  gains `cancelled`; `cli/serve.ts` `TERMINAL_TASK_STATUSES` gains
  `cancelled`. A `cancelled` dependency therefore groups its
  dependents as `unresolved-dependencies`, and a project whose only
  tasks are cancelled classifies `complete`.
- Dependent blocking on cancel (D-dependents): inside the cancel
  transaction, every task in the same project whose dependencies
  include the cancelled id:
  - `draft` → `blocked` with reason `dependency cancelled: <id>`
    (new `draft→blocked` edge, used only by this cascade);
  - `ready` → `blocked` with the same reason (existing edge);
  - `blocked` stays `blocked` (no duplicate transition);
  - any other status is left alone (a running dependent keeps its
    checkout; the scheduler never re-leases a task whose dependency
    is cancelled because draft promotion and `unsatisfiedDependencies`
    already refuse it — but a `ready` dependent of a task cancelled
    while it was already leased would have left the promotion gate;
    such a dependent keeps running and completes honestly).
  Reason strings are normalised: `dependency cancelled: <id>` exactly
  (the architect's text, lower-case `dependency`).

## 2. Store (`store/store.ts`, `store/types.ts`)

Migration 16: `ALTER TABLE tasks ADD COLUMN retry_of TEXT;`
(`TaskRow.retryOf?: string | null`). One justified column: the
`retryOf` link must survive a restart (audit) and be readable by the
UI; an event-only link would be invisible to the task list. The
column is threaded through `insertTask`, `toTask`, the GET task and
task-list serializers, `serializeTask` in serve, and the web
`TaskSummary`/`TaskDetail` types.

New Store-port methods (ADR-017: through the port only):

- `updateTaskFields(id, fields)`: partial write of `title`,
  `objective`, `acceptance_criteria`, `role`, `retry_of` — only the
  keys present are written.
- `replaceTaskDeps(projectId, taskId, deps)`: deletes the task's
  `task_deps` rows and inserts the new set, and rewrites
  `dependencies_json` in the same transaction (the row JSON is the
  promotion-time source; `dependencyIdsOf` reads it).
- `deleteTask(id)`: deletes the task's `task_deps` rows (both sides)
  and the task row. Callers guarantee the task is `draft`/`cancelled`
  with no attempts, so no `leases`/`attempts`/`checkpoints`/
  `reviews` rows reference it. Events are NOT deleted (the events
  table has no FK to tasks and the audit trail must survive).
- `taskAttempts(taskId)`: attempt count for the delete rule —
  the controller reads `row.attempt` (also stored), but the port
  method keeps the rule honest against the `attempts` table:
  `SELECT COUNT(*) FROM attempts WHERE task_id = ?`.

`priority` is omitted from `edit`: no such column exists today and
the task forbids inventing columns beyond what this design
justifies. `priority` is accepted in the request body and ignored,
exactly like unknown fields elsewhere in the command route.

## 3. Controller commands (`controller/controller.ts`, port in `types.ts`)

New port methods, each taking `(taskId, actor, opts)`:

- `cancelTask(taskId, actor, reason?)`
- `holdTask(taskId, actor, reason?)`
- `releaseHold(taskId, actor)`
- `pauseTask(taskId, actor)` — controller half; see §4 for the stop.
- `retryTask(taskId, actor)` → `{ task: TaskRow }` (the new task)
- `requestChanges(taskId, actor, note)` → `{ task, followUp }`
- `editTask(taskId, actor, patch)` → `TaskRow`
- `deleteTask(taskId, actor)` → `{ deleted: true }`

Every command appends exactly one audit event kind
`task-command { command, from, to, reason? }` (plus `followUpId`
for retry/request-changes, `deleted` for delete) in the same
transaction as the state change, actor = the handler's actor.
Refusals append a `transition-refused` event naming `from` and the
attempted `to`, and throw `IllegalTransitionError` (409) or
`ValidationError` (400) — the existing serve catch maps both.

### cancel

- Allowed from-state set: `draft`, `ready`, `blocked`,
  `checkpointed`, `retryable`, `leased`, `running`. Anything else
  (including `cancelled`) → 409 naming the current state.
- `leased`/`running`: the dispatcher stop runs first (§4); only then
  does the controller release the lease and transition. If no live
  attempt exists (e.g. leased but never launched, or a restart), the
  lease is released directly — the rule is "stop first when there is
  a live attempt".
- Dependents cascade (§1) in the same transaction.
- Checkout and branch are kept; nothing is deleted.

### hold / release-hold

- `hold`: `ready` → `blocked`, reason `owner-hold: <reason>`
  (`owner-hold` when no reason given). The reason is cleaned with
  `cleanNoteText` and capped at 200 chars.
- `release-hold`: `blocked` → `ready` only when the latest blocked
  reason starts with `owner-hold` (read via the same store-derived
  latest-blocked-reason logic as `blockedReasonsFor`). A
  dependency-blocked task is refused 409 naming its state and reason.

### pause

- `running` → `checkpointed` only. The dispatcher stops the attempt
  with `StopReason 'owner-pause'` (§4) and the controller releases
  the lease and applies the transition. The normal `resume` command
  then moves `checkpointed` → `ready`.
- "resumed after owner pause" prompt note: the dispatcher, when
  building a launch prompt for a task that previously went through an
  owner pause (latest `task-command` with `command: 'pause'` newer
  than the latest checkpoint transition), prepends an owner note
  `Resumed after owner pause.` through the existing `promptNotes`
  pipeline — i.e. it appends one synthetic note object at prompt
  build time (§ serve.ts L895 `promptNotes(store, taskId)`), so the
  note rides the notes rendering/capping in `buildTaskPrompt`
  unchanged. The exact sentence includes the architect's phrase:
  `Resumed after owner pause.` Owner notes added via `task.notes`
  continue to flow through the same pipeline.

### retry / request-changes

- `retry` allowed from `failed`, `rejected`, `cancelled`; otherwise
  409. `request-changes` allowed from `awaiting-review` only;
  otherwise 409.
- New id: `<old>-r<N>` where N is the smallest positive integer
  whose id is free (`<old>-r1`, then `-r2`, …). The same rule finds
  the follow-up id for request-changes and for the Approvals confirm
  text ("creates follow-up task <id>").
- The follow-up copies: project, title, objective, source
  requirement, scope in/out, expected tests, selected skills,
  branch (fresh `task/<newid>-<slug>` — the old branch belongs to
  audit), base ref, cost ceiling, role/minContext/requireReasoning,
  and the original dependency set (still existing tasks).
  `attempt` resets to 0; status is `draft`, promoted to `ready`
  immediately inside the same transaction when the task is complete
  and all dependencies are satisfied (same rule as draft promotion).
  `retryOf` = the original id.
- For `request-changes`, the original moves `awaiting-review` →
  `rejected` in the same transaction, the follow-up's acceptance
  criteria gain a final line `Reviewer requested: <note>` (existing
  acceptance + `\n` + line; empty acceptance becomes just the line),
  and the note is required: `cleanNoteText(note)` empty → 400
  "request-changes requires a note". The follow-up gets no review
  row until it completes (same as creation).
- The old task's branch and checkout are untouched.

### edit

- Allowed statuses: `draft`, `ready`, `blocked`. Otherwise 409
  naming the current state.
- Fields: `title`, `objective`, `acceptance`, `dependsOn`, `role`
  (`priority` ignored — §2). Text fields are trimmed; an explicitly
  empty `objective`/`acceptance` is allowed (drafts may be
  incomplete) but recorded. `role` must be one of
  `worker|architect|reviewer`, else 400.
- `dependsOn` (when present, replaces the set): every id must exist
  in the same project, never the task itself, and the resulting
  graph must be acyclic. Cycle check: DFS over `task_deps` from each
  proposed dependency following the current edges (with this task's
  edges replaced); if the task is reachable → 400
  `dependency cycle: <path>` naming the cycle, e.g.
  `dependency cycle: a -> b -> c -> a`. A 3-node cycle is a test.
- Dependencies are written via `replaceTaskDeps` (§2) in the same
  transaction as the field writes.

### delete

- Allowed: `draft` or `cancelled` with `attempt == 0` and no
  `attempts` rows. Otherwise 409 naming the current state/reason.
- The row is removed via `deleteTask` (§2); the audit event
  (`task-command { command: 'delete', deleted: true }`) is appended
  after removal (events have no FK and survive). A dependent's
  `task_deps` rows pointing at the deleted task are removed by
  `deleteTask` (§2) so no FK dangles; the dependent's
  `dependencies_json` keeps the id, which `unsatisfiedDependencies`
  already reports as `missing` — honest, and the row is gone.

## 4. Dispatcher stop seam (`cli/serve.ts`)

`ServeHandler` holds no dispatcher reference today (the dispatcher
is created in `runServe` after the handler). The seam:

- `ServeDispatcher` gains:
  `stopAttempt(taskId: string, reason: StopReason): Promise<{ stopped: boolean }>`
  — looks up the newest live attempt for the task (any token) in the
  `live` map, calls `backend.stop(handle, reason)`, awaits
  `handle.exit`, and returns whether a live attempt was stopped.
- `ServeHandler` gains a settable seam
  `private stopAttemptSeam: ((taskId, reason) => Promise<boolean>) | undefined`
  with a public setter `attachStopAttempt(fn)`; `runServe` wires it
  to `dispatcher.stopAttempt` immediately after constructing the
  dispatcher (and the handler already forwards through
  `controllerForDispatch()`'s proxy for ticks). When the seam is
  absent (serve with `dispatch: null`, tests without a dispatcher),
  cancel/pause of `leased`/`running` falls back to releasing the
  lease directly — documented as the no-live-attempt path.

Exit mapping (`applyAttemptExit` + execution `StopReason`):

- `StopReason` (execution/index.ts) gains `'owner-pause'`;
  `AttemptExitInput.stopReason` (controller/types.ts) gains it too.
- In `applyAttemptExit`, `reason: 'killed'` with
  `stopReason: 'owner-pause'` maps `running` → `checkpointed` with
  transition reason `owner-pause` (lease released, `exitHold` set) —
  mirroring the `limit-pause` killed mapping. This makes pause
  correct even if the exit handler races the command: whoever lands
  first, the task ends `checkpointed` exactly once (the exit
  handler's fenced no-op when the task already left `running` covers
  the other order).
- For cancel of a running task the command awaits the stop and the
  exit (§4) before transitioning, so no `worker-loss` transition can
  land first: the exit handler reads the task still `running`… —
  to keep exactly one transition, the stop seam marks the live
  record `ownerStopped` before calling `backend.stop`; the exit
  handler checks that flag and skips `applyAttemptExit` for an
  owner-stopped attempt (the command owns the transition). The same
  flag covers pause. `live` record gains `ownerStopped?: boolean`.

`serializeTask` gains `retryOf`, `dependencies` (string ids),
`blockedReason` (latest blocked reason or null), and `attempt`
(already present). `task-get`/`task-list` serializers in `api.ts`
gain `retryOf` and `dependencies`; the blocked reason for the list
comes from the latest `to: blocked` transition per task (recomputed
per request from store events of the project — same derivation as
`blockedReasonsFor`, cheap for list sizes here).

## 5. API (`cli/serve.ts` `handleCommand`, `api/types.ts`)

The eight commands join the existing `switch` on
`POST /v1/tasks/:id/commands` (route scope `local` already declared
in `api/api.ts` — admission refuses read-only/remote-viewer
principals with 403 before the handler runs; no new route).

- Bodies: `{ command: 'cancel', reason? }`,
  `{ command: 'hold', reason? }`, `{ command: 'release-hold' }`,
  `{ command: 'pause' }`, `{ command: 'retry' }`,
  `{ command: 'request-changes', note }`,
  `{ command: 'edit', title?, objective?, acceptance?, dependsOn?,
  priority?, role? }`, `{ command: 'delete' }`.
- Responses: 200 `{ task }` for cancel/hold/release-hold/pause/edit;
  retry → 200 `{ task: <follow-up>, retryOf: <old> }`;
  request-changes → 200 `{ task: <rejected original>, followUp:
  <new task> }`; delete → 200 `{ taskId, deleted: true }`.
- Errors ride the existing catch: `IllegalTransitionError` → 409
  `illegal-transition` (message names the current state),
  `ValidationError` → 400 `bad-request`.

## 6. Web UI (`packages/web/src/*`)

- `tasks-model.ts`: `taskActions(status, scopes)` — pure. Returns
  `{ action, label, destructive?, requiresNote?, confirmText? }[]`
  for the status (empty for terminal `approved-merge`/`rejected`/
  `failed`/`integrated`/`reviewed`/`awaiting-review` except as
  listed below), and when the scope lacks `local` every action is
  returned with `disabled: true` and `disabledReason: 'Needs local
  access'`. Matrix:
  - `draft`: edit, cancel, delete
  - `ready`: hold, edit, cancel
  - `blocked`: release-hold (hold-reason aware at render time),
    edit, cancel
  - `checkpointed`: cancel, resume
  - `retryable`: retry, cancel
  - `leased`/`running`: pause, cancel
  - `awaiting-review`: request-changes (sheet/approvals), review
    pass/fail stay where they are
  - `failed`/`rejected`/`cancelled`: retry
  - `delete` shown only for `draft`/`cancelled` with attempt 0 —
    `taskActions` takes the summary (not just status) for the
    attempt gate: signature `taskActions(status, scopes,
    opts?: { attempt?: number })`.
- `dashboard.ts`: `STATE_LABELS.cancelled = 'Cancelled'`;
  `stateTone('cancelled') = 'failed'`; `stateMeta('cancelled') =
  { className: 'state-failed', label: 'Cancelled' }`; the state chip
  icon for `cancelled` is `x` (`Ban`-family: reuse `Ban`? the failed
  icon is `Ban` — use `X` from lucide for `cancelled` to read "x
  Cancelled" honestly). `stateMeta` gains the owner-hold blocked
  label via a new pure helper `blockedLabel(reason)` —
  `'! On hold'` when the reason starts with `owner-hold`, else
  `'Blocked'`; `StateChip`/`TasksView` render it when a
  `blockedReason` is present on the summary (falling back to the
  plain label).
- `api.ts`: `TaskSummary` gains `retryOf?`, `dependencies?`,
  `blockedReason?`; `TaskCommandBody` gains the eight commands;
  `postTaskCommand` returns `{ task?, followUp?, retryOf?,
  deleted? }` (a generic `LifecycleCommandResult`) while keeping the
  existing review/integrate callers working (they read `.value` as
  the task — the lifecycle result carries the primary task in
  `task`, so review/integrate stay compatible).
- `tasks-view.ts`: `TasksView` gains optional props
  `scopes`, `onTaskCommand(task, action)`, `onEditTask(task)`; each
  row gains a ⋯ overflow menu (button `aria-haspopup="menu"`,
  `aria-expanded`; menu `role="menu"`, items `role="menuitem"`;
  Esc closes and refocuses the button; the menu is one-open-at-a-
  time via container state in `main.tsx`). `TaskSheet` gains no new
  markup — the actions bar arrives as `children` (already rendered
  in the trailing `sheet-actions` section).
- `tasks-sheet.tsx`: `TaskSheetContainer` gains optional props
  `actions?: ReactNode` rendered inside the sheet (passed through
  as `children` when provided) — or, simpler, main.tsx builds the
  actions bar and passes it as `children` exactly as
  `TaskSheetActions` does today. No container change needed beyond
  what exists; `TaskSheetActions` in main.tsx is extended.
- `main.tsx` (ApprovalsView/TasksView wiring only):
  - `TaskSheetActions` renders the `taskActions` bar for the sheet
    task: buttons, disabled-with-reason when no local scope,
    confirm step for cancel-running and delete ("The worker is
    stopped; its branch and checkout are kept."), an inline edit
    form (title/objective/acceptance/role + same-project dependency
    picker with the server's cycle error shown verbatim), and the
    request-changes note form on `awaiting-review`.
  - `TasksView` owns the row-menu open state, the confirm dialog
    state, the toast (`.lc-toast`), and the in-flight disable set;
    commands go through `postTaskCommand`, then `reload()` (and the
    SSE refresh merges the rest). Optimistic disable: the action is
    marked in-flight before the POST resolves.
  - `ApprovalsView`/`ApprovalsTable`: adds the `request-changes`
    confirmation kind — note textarea required (confirm disabled
    while empty after trim), confirm text names the follow-up task
    id that will be created (`<id>-r<N>`, computed by the same
    smallest-free rule from the pending list), sends
    `{ command: 'request-changes', note }`, and shows the created
    follow-up id in the notice.
- `approvals-view.ts`: `ReviewConfirmation` gains
  `{ taskId, kind: 'request-changes', note: string }`; the pending
  row gains a "Request changes" action next to Pass/Fail; the
  confirm row shows the note field and the follow-up text.
- `styles.css`: one appended block `/* f7d3b67e task-lifecycle-controls */`
  with `.lc-` prefixed classes only (`.lc-toast`, `.lc-menu`,
  `.lc-actions`, `.lc-confirm`, `.lc-edit-form`, ...). No existing
  class is redefined.

## 7. Tests

- Controller (`controller/lifecycle-commands.test.ts`, new):
  every allowed transition and refusal; cancel-running with a fake
  backend-stop seam (stop called, lease released, exactly one
  transition, dependents `blocked` with the exact reason, draft
  dependent via the new edge); pause → `checkpointed` →
  prompt-note on next launch; retry linking/id rule/dependency
  carry/reset attempts; request-changes note-required/append/
  rejected; edit same-project/cycle (3-node)/self rules; delete
  rules (status + attempts) and event survival.
- Store (`store/lifecycle.test.ts`, new): migration 16 present,
  `replaceTaskDeps` keeps both sources in sync, `deleteTask` removes
  rows and leaves events, `updateTaskFields` partial writes,
  `taskAttempts` counts.
- API/serve (`cli/serve-lifecycle.test.ts`, new): 200/409/403 per
  command through the real `ServeHandler` + admission (403 via a
  read-scope principal), audit events recorded, cancel/pause stop
  seam invoked with a fake dispatcher, exit-handler race
  (owner-stop flag) leaves exactly one transition.
- Web (`packages/web/test/lifecycle-actions.test.ts`, new):
  `taskActions` matrix for every status (with/without local scope,
  attempt gate), confirm flows call the right command body,
  request-changes requires a non-empty note, edit validation shows
  the cycle error, `blockedLabel`, and the server-rendered menu/
  sheet markup (button pattern, Esc handler presence is asserted by
  render + interaction helpers where the harness allows).
