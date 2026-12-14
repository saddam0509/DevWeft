# Design

## Context

See proposal.md — Why. Three independent defects from R-K20 evidence
F4/F5/F6, all in already-accepted architecture space
(ADR-025 knowledge port, ADR-041 brand/UI, ADR-017 controller-owned
wiring, ADR-018 loopback API). No ADR conflict is proposed.

Key source facts (verified 2026-12-15):

- **F4:** `leadership-view.ts` `historyTable()` renders six columns
  (Event, Epoch, Holder, From→to, Time, Reason) inside
  `.gp-wrap` / `.gp-table.acc-history` with percentage widths
  (14/8/18/22/14/24). `.gp-table th,td` are `white-space: nowrap`
  with **no** `overflow: hidden`, so a long mono holder id paints
  into the next cell at 1440px. At ≤720px the table becomes a
  720px scroller inside `.gp-wrap`, also unclipped.
- **F5:** `createKnowledgeIndex(...).search()` opens the index file
  and only syncs when `handle.rebuilt` (corruption). `sync()` is
  called only from onboarding-analyse (`onboarding.ts:418`) and
  tests. Serve's `handleProjectAdd` registers the project and
  returns 201 without touching the index; `registerProject` seeds
  the same way. `knowledgeSearchSeam` delegates `search` verbatim,
  so a never-synced project returns `[]` forever and the web view
  renders "No matches for …" (`searchStateCopy` empty branch). The
  501/503 "no index yet" copy exists but only fires when the seam
  is unwired/unavailable — never for a known-but-unsynced project.
- **F6:** `controller.tick()` phase 2 promotes any complete draft
  (objective + acceptance + deps satisfied) to `ready`, phase 4
  leases it in the same tick — promote and lease are one tick apart
  at most (1s interval in serve), while a human edit takes longer.
  `holdTask` refuses from `draft` ("only a ready task can be
  held"), and `draft→blocked` is declared but `blocked` would read
  as dependency/decision-blocked, not "owner is still writing".
  `editTask` already accepts exactly `draft|ready|blocked`; the
  web `taskActions` matrix already offers Edit for those three —
  the race, not the affordance, is the defect.

## Goals / Non-Goals

**Goals:**
- No cell in the leadership-history table overlaps its neighbour at
  1440, 1024 or 390 px; full text remains available via `title`;
  scrolling (on phones) still works inside `.gp-wrap`.
- A project registered through serve is searchable for its
  README/code words without any manual sync step; a completed task
  keeps the index fresh via the existing incremental sync.
- While a project's index has never synced (or a sync is running),
  the Web UI says "Nothing indexed yet" / "Indexing…" instead of
  "No matches".
- A Web-UI task saved via "Save as draft" cannot be promoted or
  leased while held; "Mark ready" releases it into the existing
  promotion path. Edit works for `draft`, `ready`, `blocked`.
  Held-ness is durable (survives restart), visible (event reason +
  blockedReason surfacing), and needs no schema migration.

**Non-Goals:**
- No new task status, no new transition edges, no change to the
  `draft→ready` promotion rule for unheld drafts, no change to
  `owner-hold` (ready→blocked) semantics.
- No change to other `.gp-table` users (approvals already wraps;
  tasks table already truncates Title with `title`).
- No background watcher / polling sync: registration + completion
  triggers only, per the task brief ("kept fresh by existing
  incremental sync" — the mechanism exists; wiring was missing).
- No files outside the allowed set (in particular no store schema
  change, no `packages/web` rebuild config change).

## Decisions

### D1 — F4: clip `acc-history` cells, keep widths (web-ui)

Scope the fix to the leadership history table only:
`.gp-table.acc-history th, td { overflow: hidden; text-overflow:
ellipsis; }` plus `title` attributes on the Holder, From→to and
Reason cells carrying the full text. Percentages stay (they sum to
100 and fixed-layout respects them); with clipping, a long mono id
ellipsises inside its own column instead of painting over the
neighbour. At ≤720px the 720px scroller keeps working — clipping
bounds each cell to its column, so the scroller shows the same
columns, fully inside their cells. Alternative (stack From→to on
two lines) rejected: it changes the table's one-line row rhythm
and the `data-label` card rendering; ellipsis + `title` matches
the established Tasks-table Title pattern (web-ui spec, "Tasks
table follows the brand guide").

### D2 — F5: sync on registration + completion; synced signal on the port

- **Registration:** `handleProjectAdd` (serve.ts) calls
  `this.knowledgeIndex().sync(id, { reason: 'manual' })` after the
  project row lands and `repositories[id]` is set, wrapped in
  try/catch: a sync failure (unknown project race, IO error) is
  logged as a store event (`knowledge.sync-failed`, actor `serve`)
  and never fails the 201. `registerProject` (the startup seed
  path) does the same best-effort sync so a project registered
  before this fix becomes searchable on the next serve start.
  Sync is synchronous and in-process (ADR-025: "sync runs in the
  controller process") — for the small repos this serves, the
  registration latency is acceptable and matches onboarding's
  existing synchronous `sync('manual')`.
- **Task completion:** serve wires the port's existing
  `task-completed` reason. The natural seam is `ServeHandler.tick()`
  post-pass or the completion path in the dispatcher — the
  simplest correct seam inside the allowed file is: after
  `controller.tick()` in `ServeHandler.tick()`, diff task statuses
  for tasks that newly reached a completed-ish terminal state
  (`awaiting-review` is the worker-completion state; the spec
  scenario says "a task completes") and sync that project once per
  tick per completed project, best-effort with the same
  `knowledge.sync-failed` event on error. (If a cleaner
  completion hook exists in serve at implementation time, use it;
  the requirement is the trigger, not the seam.)
- **Honest empty state:** the `KnowledgeIndex` port gains
  `synced(projectId): boolean` (true once any sync has completed
  for that project — tracked via the existing `meta` table key
  `last-sync-at`, written by `syncIndex`) and
  `documentCount(projectId): number` (rows in `files`). The web
  search outcome becomes three-way: results / empty-never-synced
  ("Nothing indexed yet") / empty-synced ("No matches"). The
  signal reaches the web view through the existing search seam
  response: serve's `knowledgeSearchSeam()` stays `search`-only
  for the API, but the API search route response gains `synced:
  boolean` and `documents: number` fields (additive, read-scope),
  and `searchKnowledge` in `packages/web/src/api.ts` returns them
  alongside rows. MCP/CLI consumers ignore the extra fields.
  "Indexing…" is shown by the web view while a search for a
  never-synced project is in flight (loading state already exists);
  after the response, never-synced reads "Nothing indexed yet —
  indexing runs when a project is registered or a task completes"
  with the CLI hint. This keeps the copy honest without inventing a
  progress stream.

### D3 — F6: `draft-held` marker, not a new state (task-lifecycle)

Reuse the owner-hold channel with a distinct reason prefix so the
two holds never confuse each other:

- New controller command `holdDraft(taskId, actor)` /
  `markReady(taskId, actor)`, exposed as API commands
  `hold-draft` and `mark-ready` (local scope, like the other
  R-N01 lifecycle commands):
  - `holdDraft`: `draft → blocked` is **not** used. Instead the
    task stays `draft` and a `task-command` event with reason
    `draft-held` is appended (via a transition-free command path,
    mirroring `appendTaskCommand`); the tick's phase 2 checks the
    latest such marker and skips promotion for held drafts,
    recording a deduplicated `queue-blocker` of classification
    `owner-only` with reason `draft-held` (visible, durable,
    restart-safe — same store-derived pattern as D4 blocker
    reasons). Non-held drafts promote exactly as today.
  - `markReady`: only from `draft` with the `draft-held` marker
    (or any draft? — see below); appends a `task-command` event
    `{ command: 'mark-ready' }` clearing the marker; the next
    tick's phase 2 promotes it through the unchanged
    `draft→ready` edge if complete. An incomplete draft marked
    ready stays `draft` with the existing `missing-decomposition`
    blocker — honest, no fake `ready`.
- Why not `draft→blocked` + `owner-hold:`? Because (a) `blocked`
  reads as "needs a decision/dependency" in every surface and the
  queue classifier treats dependency-blocked drafts specially,
  (b) `releaseHold` would return it straight to `ready`, skipping
  the completeness check the promotion phase performs, and
  (c) the task brief says the task should **keep `draft`** while
  saved as draft ("keeping `draft` and stopping scheduler leasing
  until 'Mark ready'"). The marker approach keeps status `draft`,
  keeps Edit available (draft is editable), and adds zero edges.
- Allowed-files note: the marker check lives in
  `controller.ts` phase 2 (the Graphify-named scheduler file) —
  allowed. The new controller methods + serve command cases are
  the minimal surface; `types.ts` (controller port) is in the same
  directory as the named file and is part of "the scheduler/
  controller file and their tests" — if the architect reads the
  scope strictly as `controller.ts` + tests only, the two new
  methods can live on the controller object without a `types.ts`
  change only if the port type already permits it (it does not —
  the interface is explicit). **This is the one scope judgement
  call**: `types.ts` + `tasks-model.ts`/`api.ts` (web command
  bodies) are the same-module companions of the named files; the
  alternative (no new commands at all) cannot satisfy F6. Flagged
  for architect review; everything else is strictly inside the
  listed globs.
- Web: New-task dialog gains a secondary "Save as draft" button
  next to "Create task". Both send the same `POST /v1/tasks`; the
  draft variant immediately sends `{ command: 'hold-draft' }` for
  the created id before closing (one extra local command, still
  one create). Hmm — two requests race the 1s tick: the tick
  could promote between create and hold. To close the race, the
  create body carries `draftHeld: true` and serve's task-create
  handler applies the marker in the same request (same handler
  transaction window as `createTask` returns). Controller
  `createTask` itself is untouched (other callers — CLI `task
  plan`, templates — keep today's behaviour: complete drafts
  promote on the next tick, which is the documented lifecycle).
  Serve create handler: after `createTask`, if
  `body.draftHeld === true`, call `holdDraft` before responding
  201. The race window shrinks to in-request (no tick can
  interleave a synchronous handler), and the tick test proves a
  held draft is never leased across N ticks.
- "Mark ready" affordance: `taskActions` for `draft` gains
  `{ action: 'mark-ready', label: 'Mark ready' }` (web), wired
  through `postTaskCommand` → serve `mark-ready` →
  `controller.markReady`. Server remains authority: `markReady`
  refuses 409 unless the task is `draft` (and held; an unheld
  draft is already on the promote path — marking it is a no-op
  refusal with a clear message, or simply also accepted? Decision:
  accept from any `draft`, clear marker if present, append the
  command event either way — harmless and idempotent; from any
  other status refuse 409 like the other lifecycle commands).
  Edit availability is unchanged server-side and already present
  web-side for draft/ready/blocked — the tests pin it so the race
  fix cannot regress it.

### D4 — Freshness after completion without storms

Completion sync is per-tick deduped: collect project ids of tasks
whose status changed to `awaiting-review` since the last tick
(via the events stream `transition` rows with `to:
'awaiting-review'` newer than a handler-level watermark, or
simpler: sync once per tick for any project that had a completion
transition event in this tick's window). Incremental sync is
content-hash based, so a no-op sync is cheap (walk + hash compare);
still, dedupe to one sync per project per tick. Failure →
`knowledge.sync-failed` event, tick continues. This satisfies
"kept fresh by existing incremental sync" with the mechanism that
already exists; no new watcher.

## Risks / Trade-offs

- [Registration sync blocks the 201 on a huge repo] → incremental
  sync of a 512KB-capped tree is bounded by file count; serve
  already syncs synchronously in onboarding-analyse. Best-effort
  try/catch keeps registration itself unbreakable. A repo with
  tens of thousands of files pays a one-off walk at registration
  (same cost onboarding already pays); accepted.
- [Held draft looks stuck] → phase-2 records an `owner-only`
  blocker with reason `draft-held`, so Supervision/the queue
  surfaces name the human action ("Mark ready"); the task row
  keeps showing `draft`, and Edit stays one click away.
- [`meta.last-sync-at` key in index file] → private to the index
  layout (version stays 1; additive key). Old index files simply
  have no key → `synced()` false → first post-upgrade sync sets it.
  No layout bump needed; if the architect prefers, bump
  `INDEX_LAYOUT_VERSION` — flagged as open question, not blocking.
- [Extra response fields on knowledge search] → additive only;
  existing consumers read `results` and ignore the rest. The
  archived contract's "empty list, not an error" still holds.
- [Two-step create (create + hold-draft command)] → collapsed to
  one request via `draftHeld` on the create body (D3); the
  separate `hold-draft` command exists for the "Edit → keep as
  draft" path and tests.

## Migration Plan

No data migration. Index files gain a `meta` row on first sync
(additive). Behaviour changes are serve/web/controller only;
rollback is a plain revert. Verification: targeted tests (below),
then `npm run typecheck`, `node --test packages/web/test/*.test.ts`,
`npm run check`, `openspec validate rk20-ui-fixes --strict`, and
screenshots at 1440 dark/light + 390 under
`docs/research/evidence/rk20-ui-fixes-2026-12-15/`, each <300KB.

## Open Questions

- Index layout version bump for the `meta` key (default: no bump,
  additive key) — architect to confirm at review.
- `types.ts` companion-file reading of the allowed set (D3) —
  architect to confirm at review. No other scope judgement calls.
