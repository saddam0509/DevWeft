# Tasks: project-open-and-workspace-resume

- [x] 1.1 Add local-scope `GET /v1/fs/browse` handler and seam in `packages/devweft/src/api/api.ts` and `packages/devweft/src/cli/serve.ts` with tests (Windows drive roots, POSIX home, symlink/permission/scope refusal).
- [x] 1.2 Upgrade Web UI `Register project` modal in `packages/web/src/shell.tsx` / `project-open-modal.tsx` with folder browser, Git/OpenSpec badges, and consistent empty-state copy in `projects-view.ts`.
- [x] 1.3 Add TUI `open project` overlay/action wired to `/v1/fs/browse` and `POST /v1/projects` in `packages/devweft/src/tui/` and `cli/tui.ts`.
- [x] 1.4 Verify end-to-end on Windows against a real disposable Git+OpenSpec repo.
- [x] 1.5 Run `openspec validate project-open-and-workspace-resume --strict` and update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md`.
