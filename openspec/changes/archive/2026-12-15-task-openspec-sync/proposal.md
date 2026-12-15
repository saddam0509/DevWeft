# Task ↔ OpenSpec synchronisation (R-U03)

## Summary

Per the owner decision of 2026-12-15 (OWNER-UI-FEEDBACK-2026-12-15, UF-12/13/14),
**every DevWeft task belongs to an OpenSpec change located in the project's
repository**. Creating a task manually — in the Web task dialog, in the TUI
new-task flow, through `devweft task create`, or via the API — either appends
the task to an existing change's `tasks.md` or creates a new change (a
proposal stub plus `tasks.md`). From then on the two stay in sync:

- the store is the source of truth for **runtime status** (a checkbox ticked
  `- [x]` in `tasks.md` follows the task reaching `integrated` or
  `approved-merge`);
- git is the source of truth for **spec text** (proposal, requirements,
  design, and the task line's wording).

`changeName` is **required** on every manual create (Web dialog, TUI, CLI,
API) and `specItemId` is the stable line id. Only migration-era rows are
standalone (one clearly visible warning in every view); the one-time
`devweft spec link` assigns each a change or a generated `legacy-tasks`
change. `tasks.md` writes are git commits on the project's configured
integration branch — never silent working-tree edits — refused when the
tree is dirty and written atomically under a lock.

## Why

UF-13: "Creating a task manually must update OpenSpec, so the two stay in
sync." The owner wants to see, in the project repository, exactly what work
exists and how far it has got. UF-12 asks where project files and specs live
when planning starts; UF-14 requires the Web UI and TUI to share one data and
process model, so the sync belongs in one shared module, not in two UIs.

Today tasks carry no change link at all. The only existing change→task code
is `egmreview/runner.ts`'s `changeNameForTask()`, which guesses a change name
from the task title (an `m\d{2}-…` token) and is used only to copy change
documents into an EGM review folder. There is no `tasks.md` parser/writer, no
`change_name` column, and no propagation in either direction of anything.

## Traceability

- **PRD ids:** DW-003 (loopback API contract), DW-004 (task model),
  DW-009 (task lifecycle), DW-015 (project onboarding), DW-017 (shared
  web/TUI view model), DW-019 (terminal task creation), DW-024 (local
  admission and bounds).
- **ADR ids:** ADR-014 (task lifecycle states), ADR-017 (durable store),
  ADR-018 (loopback HTTP/JSON + SSE), ADR-020 (Ink TUI), ADR-028 (repo
  layout and branch naming), ADR-036 (OpenSpec workflow), ADR-039
  (development operations). No ADR is contradicted; no new dependency.
- **GitHub issue:** none yet (spec-only change).
- **EXECUTION.md scenarios:** task creation and lifecycle scenarios.
- **Owner input:** UF-12, UF-13, UF-14 in
  `docs/requirements/OWNER-UI-FEEDBACK-2026-12-15.md`, and the owner decision
  of 2026-12-15, items 1 and 3.

## Capabilities

### New capabilities

None. The behaviour adds requirements to existing living specs.

### Modified capabilities

- **`task-lifecycle`** — ADDED: a task belongs to a change
  (`changeName` required on manual create, `specItemId` on
  `TaskInput`/`TaskRow`, migration; legacy standalone rows warned, the
  one-time `devweft spec link` migrates them), manual creation appends to
  `tasks.md` or creates a stub change (with `changeName` validation), the
  status→checkbox mapping (tick only on `integrated`/`approved-merge`,
  `failed` annotated, hand tick = owner-confirmed audited `task-complete`),
  the conflict rules (store for status, git for text, writes committed on
  the integration branch under a lock; disagreements surfaced, never
  silently reverted), explicit-sync-only with an optional watcher, the
  archived-change rule, and duplicate-safe `specItemId` reuse. MODIFIED:
  "Task contract" gains the two link fields and the stub-creation rule —
  every existing scenario copied verbatim, plus new link scenarios.
- **`client-api`** — ADDED: the task-create endpoints accept an optional link
  (`createTask` command carries `changeName`/`specItemId`), the change list
  reads metadata from the project's `openspec/changes/` (name, checkbox
  counts, archived flag), and no file watcher is started by default. The
  existing versioned, admitted, loopback contract is reused unchanged.
- **`web-ui`** — MODIFIED: the "Task views over the existing contract"
  requirement gains the change-picker (with "New change" that creates a stub
  from the task title), the task→change link in the task list/detail with a
  `tasks.md#<specItemId>` anchor, and the clearly visible standalone-task
  warning. Every existing scenario copied verbatim, plus new link scenarios.
- **`project-onboarding`** — ADDED: where a project's files and specs live
  (`<project>/openspec/changes/[archive/]<change>/tasks.md`, linked tasks,
  the `>20` untracked-changes hint, planning-start questions). Existing
  requirements unchanged.

## Out of scope

- Implementation. This change is the specification only; implementation is a
  later pair of IMPL tasks (new module `packages/devweft/src/specsync/`).
- Any remote or hosted service, any network call.
- Any modification of the OpenSpec CLI, of `openspec/config.yaml`, or of the
  `project planning` / `openspec propose` templates.
- The project file tree view (R-U04, UF-12 file visibility) — §"project
  planning" here covers where specs live, not the read-only file browser.
- The Web UI modal / design-system pass itself (R-U01). This change specifies
  the contract the modal consumes.
- A file watcher process by default (explicit sync only; watcher deferred).

## Owner approval required

None. No new dependency, no spend, no install, no GitHub setting, no ADR
change. The sync writes only inside the project's own repository.
