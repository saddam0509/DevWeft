# Proposal

## Why

R-K20 (clean Ubuntu install + end-to-end run, 2026-12-15) found three
Web UI defects that block the installed-app acceptance path:

- **F4** — Agents › Workers leadership-history table: Holder / From→to /
  Time columns collide at 1440px. A direct inspection shows the cause:
  `.gp-table th, td` are `white-space: nowrap` with no `overflow`
  clipping, so long cells paint under their neighbours inside the
  fixed-layout wrapper (the `≤720px` block forces a 720px scroller,
  which hides it there, but wide screens clip nothing).
- **F5** — Knowledge search returns "No matches" for words present in
  project code/README. Root cause confirmed in source:
  `ServeHandler.knowledgeIndex()` lazily builds an index whose
  `search` only auto-syncs after a corrupt rebuild; the only sync
  trigger in serve is onboarding "analyse". A registered project is
  **never** indexed, and there is no `task-completed` sync wiring in
  serve either (`SyncReason` exists in the port; nothing calls it).
  The web view also cannot distinguish "index empty" from "no match".
- **F6** — Editing a just-created Web-UI task races the scheduler: a
  complete `draft` is promoted `draft→ready→leased→running` on the
  next 1s tick, well before the user finishes editing, and the server
  correctly refuses the edit. The existing owner hold cannot fix
  this alone: `holdTask` is `ready→blocked` only (draft refuses), so
  a fresh `draft` cannot be held before promotion.

## What Changes

- **F4 (web-ui):** leadership-history cells get fixed widths with
  ellipsis clipping (`overflow: hidden; text-overflow: ellipsis`)
  and a `title` carrying the full text, so no column overlaps at
  1440, 1024 or 390 px; the From→to cell keeps both ids readable
  (truncated with tooltip, never colliding).
- **F5 (knowledge-index / knowledge-search / web-ui):** a registered
  project is indexed on registration (`handleProjectAdd` +
  `registerProject` seed path) and kept fresh by an incremental sync
  after task completion (wired in serve); sync failures are
  best-effort (a failed sync never breaks registration or completion).
  The knowledge index gains a "has been synced / row count" signal so
  surfaces can honestly show "Indexing…" / "Nothing indexed yet"
  instead of "No matches" before the first sync lands.
- **F6 (task-lifecycle / web-ui):** the New-task dialog gains a
  "Save as draft" action. A task saved as draft stays `draft` and is
  not promoted or leased by the scheduler while a new
  `draft-held` marker (an owner-hold-style event reason consumed by
  the tick) is present; "Mark ready" clears the marker and lets the
  existing `draft→ready` promotion proceed. No new task status and no
  new transition edges: `draft→ready` already exists, and the tick's
  phase 2 simply skips held drafts (recording the reason), mirroring
  how `owner-hold` already withholds leasing. Edit stays available
  for `draft`, `ready` and `blocked` (server already allows exactly
  these; the web menu must keep offering it).

## Capabilities

### New Capabilities
- none

### Modified Capabilities
- `web-ui`: leadership-history table clipping at 1440/1024/390;
  knowledge empty-state honesty ("Indexing…" / "Nothing indexed
  yet"); New-task "Save as draft" choice and "Mark ready" action;
  Edit offered for draft/ready/blocked.
- `knowledge-index`: sync on project registration and on task
  completion (serve wiring); synced/row-count signal.
- `knowledge-search`: search before first sync reports the
  not-yet-indexed state instead of a bare empty list.
- `task-lifecycle`: a draft-held marker withholds scheduler
  promotion until the owner marks the task ready; hold semantics
  reuse the existing owner-hold reason channel.

## Traceability

- PRD: DW-003, DW-013, DW-024
- ADR: ADR-025, ADR-041 (plus ADR-017, ADR-018 already governing the
  wiring)
- Evidence: `docs/research/evidence/installed-e2e-2026-12-15/README.md`
  F4/F5/F6
- GitHub issue: none yet
- EXECUTION.md: none affected — no scenario text changes (the
  `draft→ready` promotion scenario gains a held-draft exception;
  EXECUTION lifecycle text is unchanged)

## Impact

- Affected code (task scope): `packages/web/src/**`,
  `packages/web/test/**`, `packages/devweft/src/knowledge/**`,
  `packages/devweft/src/cli/serve.ts` (knowledge sync wiring only),
  the scheduler/controller file named by Graphify for draft
  promotion (`packages/devweft/src/controller/controller.ts`) and
  their tests, plus this change under
  `openspec/changes/rk20-ui-fixes/**`. Screenshots under
  `docs/research/evidence/rk20-ui-fixes-2026-12-15/` (evidence only).
- APIs: one new task command (`mark-ready`) on the existing
  local-scope command route, and one new read field on the knowledge
  search response is **not** required — the synced signal rides the
  existing `KnowledgeIndex` port (`synced`/`documentCount`) and the
  API search response stays `{ results }`; the web view's honesty
  comes from the port signal surfaced through serve's search seam
  response only if needed (see design.md decision D2). No schema
  change: the draft-held marker is an events-stream reason, like
  `owner-hold`.
- No new dependency, spend, install, or GitHub setting; no owner
  approval required.
- Out of scope: F1/F2/F3/F7 of R-K20; truncating other `.gp-table`
  users beyond the leadership history (the fix is scoped to
  `acc-history`); a general "paused draft" status.
