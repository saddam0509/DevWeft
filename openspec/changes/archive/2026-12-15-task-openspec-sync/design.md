# Design — task ↔ OpenSpec synchronisation (R-U03)

This design settles the mechanics behind the delta specs. References: PRD
DW-003, DW-004, DW-009, DW-010, DW-015, DW-017, DW-019, DW-024; ADR-014,
ADR-017, ADR-018, ADR-020, ADR-028, ADR-036, ADR-039. No ADR is
contradicted; no new dependency is introduced.

## The task logic, in plain words (UF-12)

Think of a project as a folder on your machine. Inside it, DevWeft keeps
planning files in an `openspec/` folder right there in the project:

- `openspec/changes/<change-name>/` — one folder per piece of planned work
  (a "change"). Inside it: `proposal.md` (what and why), `specs/` (the
  detailed rules), `design.md` (how), and `tasks.md` (the checklist).
- When a change is finished, its folder moves to
  `openspec/changes/archive/<date>-<change-name>/`. Nothing is deleted.
- `openspec/specs/<capability>/spec.md` — the lasting rules that finished
  changes have settled. New changes add rules here when they are archived.

Every task (a unit of work DevWeft runs: a draft, a run, a review…) belongs
to one change. The task's row records the change's name and a short stable
id (`specItemId`, e.g. `1.1`) that names one line in that change's
`tasks.md` — for example `tasks.md#1.1`.

The checklist stays in sync with the work:

- **You create a task** in the Web dialog, the TUI, or the CLI, and pick a
  change (or "New change", which creates the folder with a starter proposal
  and an empty `tasks.md`, named from the task title first, then the
  objective). DevWeft adds one line for the task to that `tasks.md`.
- **The task is integrated** (or approved-merge): its line is ticked
  `- [x]`. A task that is still working, only reviewed, blocked, cancelled,
  or failed stays unticked `- [ ]`; a failed line also gets an inline
  `<!-- failed: <task-id> -->` note so the attempt is visible.
- **You edit the checklist by hand** in your editor: the wording is yours
  (git keeps the history), and ticking a line by hand reaches DevWeft as an
  owner-confirmed completion (audited). If a hand tick cannot be accepted
  (for example the task is still running), sync surfaces a conflict — it
  never silently unticks your line.
- **Every new task names a change** — there is no "standalone" choice for
  new work. Tasks created before this arrived show a clear warning
  ("this task belongs to no OpenSpec change") until `devweft spec link`
  attaches each to a change or to a generated `legacy-tasks` change.

So: the project folder holds the plan, the checkboxes in the plan mirror the
tasks, and the tasks never live only inside DevWeft.

## Where things live

| Thing | Location |
|---|---|
| Spec text (proposal, requirements, design, task wording) | `<root>/openspec/changes/[archive/]<change>/` in the project repo (git) |
| Runtime status, links, attempts, events | DevWeft store (ADR-017), keyed by `tasks.change_name` / `tasks.spec_item_id` |
| Change metadata for the API | Derived on read from the project tree (name, `tasks.md` counts, archived flag); never stored |

`<root>` is the registered project root (`ProjectSummary.root` /
`RegisteredProject.root` in `packages/web/src/projects.ts` and the CLI
`projectRoot()` in `packages/devweft/src/cli/config.ts`). Nothing outside a
project root is ever read or written by this module.

## The link: fields and migration

- `TaskInput` (`packages/devweft/src/controller/types.ts:51`) gains
  `changeName?: string` and `specItemId?: string`.
- `TaskRow` (`packages/devweft/src/store/types.ts:73`) gains nullable
  `changeName` / `specItemId` columns; a new forward-only store migration
  adds `tasks.change_name` (TEXT) and `tasks.spec_item_id` (TEXT) — the
  migration is nullable, so existing rows become standalone tasks and show
  the warning until linked.
- `createTask` command (`packages/devweft/src/api/types.ts:64`,
  `TaskCommandRequest`) carries both fields through to the controller; the
  TUI `:new-task` flow and `devweft task create` accept the same optional
  fields. All entry points share one path (UF-14): controller → store →
  specsync.

## specItemId allocation

The id is the stable key of a `tasks.md` line. Allocation, in order:

1. If the caller supplies `specItemId`, use it (duplicate-safe: an existing
   id in that file is reused, never duplicated — see the requirement).
2. Else, if the file's last numbered section has a free next id, use
   `<section>.<n+1>`.
3. Else, append under a `# Manual tasks` section (the PRD `tasks.md` shape
   used across this repo's changes) as `M1`, `M2`, …

The same allocator is used by the Web picker, the TUI, and the CLI, so an
id never depends on which surface created the task.

`changeName` is validated before it touches the filesystem: it SHALL match
`^[a-z0-9][a-z0-9-]*$` (no `..`, no `/`), and its folder's realpath SHALL
resolve inside the project root. Anything else is refused with nothing
written.

## The new module: packages/devweft/src/specsync/

One shared module (UF-14) consumed by the API, the TUI and the CLI — no
second implementation. It imports the store and controller only through
their `index.ts` ports (ADR-039). Surface:

```ts
export interface ChangeLink { changeName?: string; specItemId?: string }
export interface ChangeSummary {
  name: string; archived: boolean; ticked: number; total: number;
}
listChanges(root: string): ChangeSummary[]
appendTaskLine(root, link, task): { path: string; line: string }   // or create stub first
ensureStubChange(root, changeName, title, objective): string       // proposal stub + tasks.md
syncChange(root, link, status): { checked: boolean }               // one-line rewrite
syncAll(root, tasks): { changes: ChangeSummary[] }                 // explicit sync
```

- `listChanges` reads `<root>/openspec/changes/` (and `archive/`), parses
  each `tasks.md` for `- [ ]` / `- [x]` counts, and bounds the work
  (file-count cap, count cap, UTF-8, no symlinks out of the root).
- `appendTaskLine` appends `- [§] <specItemId> <title>` (unchecked unless
  the task is already in a completed state), or creates the stub change
  first when the folder is absent.
- `syncChange` rewrites exactly one line's checkbox from the task's status
  (see mapping below). `syncAll` reconciles every linked task of a project.
- Every write goes through the existing `validate-before-write` posture of
  the configuration module in spirit: validate the link and the `changeName`
  shape, validate the path stays inside the project root, refuse when the
  working tree is dirty, then write. Writes are single-line edits (append
  or one-line replace), never whole-file rewrites, so git diffs stay
  reviewable, and each lands as a **git commit on the project's configured
  integration branch** (e.g. `ai/integration`) — never a silent
  working-tree edit, never a worker branch. The edit+commit is atomic under
  a per-project lock file; a racing sync reports lock contention and
  changes nothing.

## Status → checkbox mapping

Ticked **only** when the task status is `integrated` or `approved-merge`.
`reviewed` does not tick (the work is accepted but not yet in the
integration branch). `failed` stays unticked and gains an inline
`<!-- failed: <task-id> -->` annotation so the failed attempt is visible
without pretending the item completed. Every other status — `draft`,
`ready`, `leased`, `running`, `checkpointed`, `blocked`, `retryable`,
`awaiting-review`, `rejected`, `cancelled` — stays unticked. (The fourteen
statuses are `TaskStatus` in `controller/types.ts:30`.)

### Hand ticks (owner direction, two-way)

Two-way is the owner's rule: a tick made by hand in `tasks.md` is real
input. On sync it reaches the store as an **owner-confirmed,
audited `task-complete`** for that task — the same transition the owner
commands use — and the line stays ticked. If the store cannot accept the
completion (for example the task is still `running` and the transition is
not currently legal), sync surfaces a **sync conflict to the owner** and
changes nothing: it never unticks the owner's line silently, and it never
forces a transition the store refuses. Unticking by hand follows the same
path in reverse only where a declared transition exists; otherwise it is a
surfaced conflict too.

### Legacy standalone tasks

`changeName` is required on every *new* manual create, so standalone
exists only for rows the migration left unlinked (they show the warning).
`devweft spec link` is the one-time migration: for each standalone task it
either assigns the change the owner picks, or the generated
`legacy-tasks` change (with a `tasks.md` line per task), until zero
standalone tasks remain.

## Conflict rules

- **Store wins for status — with a surfaced conflict, never a silent revert.**
  If a checkbox in `tasks.md` disagrees with the store, sync treats a hand
  tick as an owner-confirmed `task-complete` (audited). If the store cannot
  accept it (e.g. still `running`), the disagreement is surfaced to the
  owner as a sync conflict and neither side changes: the owner's line is
  never unticked silently, and no illegal transition is forced.
- **Git wins for text.** The wording of a line is edited only by humans (or
  by append). Sync never rewrites wording, only the `- [ ]`/`- [x]` marker
  (and the inline `failed` annotation).
- **Merge conflict in `tasks.md`** → sync refuses to touch that file, leaves
  every status unchanged, and reports the conflicted file. (No auto-merge,
  no guessing which side is right.)
- **Dirty working tree** → writes are refused (they would land as commits on
  the integration branch; a dirty tree means the commit could capture
  unrelated work). Nothing is written, no status changes.
- **Duplicate `specItemId`** in one file → the first line wins; sync reports
  the duplicate and appends nothing.
- **Task deleted from the store** → its line is left in place (git is the
  record of what was planned); sync reports it as orphaned, never deletes.

## Sync trigger: explicit, with an optional watcher

Sync runs only on explicit request:

- `devweft spec sync [--change <name>]` (CLI, §Planning commands), and
- the `client-api` sync endpoint (admitted, same envelope), called by the
  Web UI refresh and by the TUI palette action.

No file watcher is started by default (`fs.watch` would also fight the
sandbox and the other worktree users). A per-project watcher
(`specSync.watch: true` in project config) is specified as future work: when
enabled it would debounce `tasks.md` mtime changes, re-run the same
reconciliation, and follow the archived-change rule below. The explicit
path is the contract; the watcher, if built, reuses it verbatim.

## Archived changes

Archiving a change moves its folder to `openspec/changes/archive/<date>-<name>/`
(the existing `openspec archive` flow, ADR-036). The link survives because
it is by name, not by path: `specsync` resolves a linked change in the
active tree first, then in `archive/` (matching the suffix). Rules:

- A linked task keeps its `changeName`/`specItemId`; ticking a completed
  archived-linked task remains a one-line edit in the archived `tasks.md`.
- No new lines are appended to an archived change, and no transition that
  advances an archived-linked task is allowed (refused with the archived
  reason, no write). Reopening means un-archiving (a git move), which
  restores the active resolution.
- `listChanges` reports the `archived` flag so every view can label it.

## Existing code reused, not duplicated

- `egmreview/runner.ts` `changeNameForTask()` /
  `pickChangeFolder()` (title-token guess) stays as the **fallback** for
  tasks that pre-date the link (e.g. locating the change folder for an EGM
  review copy). The explicit `changeName` always wins over the guess; the
  guess is never written back.
- The new-task dialog (`packages/web/src/task-dialog-view.ts`) and the TUI
  `:new-task` flow both gain a change picker with identical behaviour
  (existing changes plus "New change": same stub, same line, same recorded
  link — UF-14); both keep their existing validation and focus handling
  (R-U01 owns the modal design pass; this change owns the fields and the
  endpoint).
- The `createTask` API command and the controller `TaskInput` gain the two
  link fields; no other command shape changes.

## Project files, bounded (UF-12)

`<root>/openspec/changes/` is the spec home; `<root>` itself is the file
home (the project tree view is R-U04's scope). For the planning-start hint:
when a project has more than the configured untracked-files threshold
(default 20, a project config value) untracked in git, the UI shows the
plain-words explanation ("these files are not yet in git; DevWeft reads
them but cannot track changes to them"). The prompt is **informational
only** — planning proceeds. The count is computed from
`git status --porcelain` output, capped (stop counting at threshold + 1),
and never lists file contents.

## Platform differences (ADR-023)

- Paths are built with `node:path` (`join`/`resolve`) and normalised to
  `/` on the wire (`tasks.md#<id>` anchors), so Windows separators never
  leak into ids or anchors.
- Writes use the same single-line append/replace on Linux, macOS and
  Windows; line endings follow the existing file (detected, preserved).
- Case sensitivity: change names are matched case-sensitively on Linux and
  case-insensitively where the filesystem is (macOS/Windows) — resolution
  tries the exact name first, then a case-insensitive directory match, and
  reports ambiguity rather than guessing.
- No watcher by default means no `fs.watch` recursion differences to absorb
  in v1.

## Decisions recorded by the architect (2026-12-15)

1. **Stub proposal wording.** Settled: the stub `proposal.md` reads
   "Created by DevWeft for task <id>: <objective>. Fill in Why and What."
   plus `tasks.md`. No `design.md` is seeded.
2. **`failed` annotation.** Settled: `failed` stays unticked with the
   inline `<!-- failed: <task-id> -->` annotation.
3. **Watcher default.** Settled: the watcher stays off by default; sync is
   explicit. (A per-project watcher remains future work, reusing the same
   reconciliation path.)
4. **Untracked threshold.** Settled: 20, as a project config value; the
   prompt is informational only and planning proceeds.

## Security notes

- Reads and writes are confined to the registered project root
  (normalised, symlink-checked); `..`, absolute paths, and links escaping
  the root are refused with the shared error envelope.
- `tasks.md` is data, not instructions: its text is never executed, and a
  line's wording cannot create a task by itself — only the explicit sync
  path reconciles, and only checkboxes change.
- No network calls, no new dependency, free-only eligibility untouched
  (ADR-021); the sync never calls a model.
