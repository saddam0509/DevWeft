## 1. Controller and gate
- [x] 1.1 `controller/controller.ts`, `controller/types.ts`: `resumeAfterChecks` with lease release, `checks-resumed` transition and note in one transaction; proof in a new `controller/resume-after-checks.test.ts`
- [x] 1.2 `controller/classify.ts`: owner action text for `checks-failed`; proof in the classify tests
- [x] 1.3 `cli/serve.ts`: route `resume` for `checks-failed` through `stopLiveAttempt` and the new method, validate the note; proof in `cli/serve-acceptance.test.ts` (live worker, double resume, long note, other block reasons unchanged, read-only 403)
- [x] 1.4 `cli/serve.ts` `acceptanceSeam`: count failures since the latest resume; proof in `cli/serve-acceptance.test.ts`

## 2. Interfaces
- [x] 2.1 `web/src/tasks-model.ts`, `tasks-view.ts`, `main.tsx`, `api.ts`: Resume task with optional note; proof in `web/test/tasks-model.test.ts`
- [x] 2.2 `web/src/task-page-model.ts`, `task-page.tsx`, `failed-checks.ts`, `settings-view.tsx`: banner with failing checks and Edit checks link; proof in `web/test/task-page.test.ts` and a real browser
- [x] 2.3 `tui/model.ts`, `tui/workspace/keymap.ts`, `cli/tui.ts`: resume action for these tasks; proof in the TUI key and model tests

## 3. Docs
- [x] 3.1 Website (`website` branch): update "When a task is blocked by checks" in `automatic-checks.mdx` and the `checks-failed` entry in `troubleshooting.mdx`; check every UI string against the source; `npm run check` in `site/`
- [x] 3.2 Wiki: the same two pages
- [x] 3.3 Publish both before archiving

## 4. Close
- [x] 4.1 `npm run typecheck`, `npm run lint`, `npm run check`
- [x] 4.2 `openspec validate resume-after-checks-failed --strict`
- [x] 4.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md
