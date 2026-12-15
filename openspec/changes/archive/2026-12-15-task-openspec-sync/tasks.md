# Tasks — task-openspec-sync (implementation, later IMPL tasks)

This change is specification-only (R-U03). The tasks below are for the
implementing worker(s); each names the files/modules it touches and the
check that proves it. Nothing here is ticked yet.

## 1. Store link columns and migration

- [x] 1.1 `packages/devweft/src/store/types.ts` — add nullable
  `changeName` / `specItemId` to `TaskRow`; `packages/devweft/src/store/store.ts`
  — forward-only migration adding `tasks.change_name` / `tasks.spec_item_id`;
  `devweft spec link` (one-time) assigns every standalone row a change or the
  generated `legacy-tasks` change. Proved by:
  `node --test packages/devweft/src/store/store.test.ts` (schema carries the
  columns; pre-migration rows read as standalone; spec-link cases leave zero
  standalone tasks).

## 2. specsync module (shared by API, TUI, CLI — UF-14)

- [x] 2.1 `packages/devweft/src/specsync/index.ts` — `listChanges(root)`
  (metadata from `<root>/openspec/changes/[archive/]`, bounded, symlinks
  refused). Proved by: `specsync/index.test.ts` list/count/archived cases.
- [x] 2.2 `packages/devweft/src/specsync/index.ts` — `ensureStubChange` +
  `appendTaskLine` (stub proposal + `tasks.md`, duplicate-safe
  `specItemId` reuse, `specItemId` allocator). Proved by: append/create/
  duplicate cases in the same test file against a temp project tree.
- [x] 2.3 `packages/devweft/src/specsync/index.ts` — `syncChange` /
  `syncAll` (tick only on `integrated`/`approved-merge`, `failed`
  annotation, hand tick → owner-confirmed audited completion or a surfaced
  conflict, git-conflict refusal, dirty-tree refusal, atomic commits on the
  integration branch under a lock, no wording rewrite). Proved by:
  mapping-table test over all fourteen `TaskStatus` values, the hand-tick
  acceptance/refusal cases, the dirty-tree case, and the concurrent-write
  lock case.

## 3. Controller + API link plumbing

- [x] 3.1 `packages/devweft/src/controller/types.ts` /
  `controller.ts` — `TaskInput.changeName` / `specItemId`; manual create
  with a link calls specsync; transitions that complete a task tick its
  line; archived-linked advances refused. Proved by:
  `packages/devweft/src/controller/controller.test.ts` link cases
  (standalone warning recorded, tick on completion, archived refusal).
- [x] 3.2 `packages/devweft/src/api/types.ts` / `api.ts` — `createTask`
  command carries the link fields; change-list and sync endpoints behind
  admission with the shared error envelope. Proved by:
  `packages/devweft/src/api/api.test.ts` admission/link/sync cases
  against a real loopback server.

## 4. Surfaces

- [x] 4.1 `packages/web/src/task-dialog-view.ts` — change picker (existing
  changes + "New change"), link shown in task list/detail, standalone
  warning. Proved by: `packages/web/test/task-dialog-*.test.ts` and the
  existing web test suite.
- [x] 4.2 `packages/devweft/src/tui/` — `:new-task` picker (existing
  changes + "New change", identical behaviour to the Web dialog, UF-14).
  Proved by: the TUI model tests.
- [x] 4.3 `packages/devweft/src/cli/` — `devweft task create --change …`
  and `devweft spec sync`; the >20 untracked-files prompt at planning
  start. Proved by: the CLI tests.

## 5. Validation and handover

- [x] 5.1 `openspec validate task-openspec-sync --strict` and
  `openspec validate --all --strict` clean.
- [x] 5.2 Update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` in the — status refreshed at R-U02b/U05b integrate 2026-12-15
  integration commit (architect), refresh Graphify, archive the change
  after review.
