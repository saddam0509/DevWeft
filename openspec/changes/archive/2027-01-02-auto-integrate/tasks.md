# Tasks: auto-integrate

Paths are under `packages/devweft/src/` unless they start with `web/`, `docs/` or `site/`. `web/` means `packages/web/`.

## 0. Approval
- [x] 0.1 Record approval of `proposal.md` and apply the amendments. Done 2027-01-02: ADR-028 and ADR-046 amended.

## 1. Store and controller
- [x] 1.1 `store/store.ts`, `store/types.ts`: next free migration for `projects.auto_integrate`, accepted by `addProject`, with get and set; update schema pins; proof in `store/projects.test.ts` and `store/migrations.test.ts`
- [x] 1.2 `controller/controller.ts`, `controller/types.ts`: automatic variant of `integrate` that adds `trigger` and `reviewer` and refuses without a seam; proof in `controller/integrate.test.ts`

## 2. API
- [x] 2.1 `api/api.ts`, `api/phone.ts`, `cli/serve.ts`: the read, enable and disable routes, the passkey gate and the audit event; proof in a new `cli/serve-auto-integrate.test.ts` and `api/phone-routes.test.ts`
- [x] 2.2 `cli/serve.ts` `handleProjectAdd`: validate and store `autoIntegrate`; proof in `cli/serve-project-create.test.ts`
- [x] 2.3 `cli/serve.ts` review handler: one automatic attempt and the `autoIntegration` response; proof in `cli/serve-auto-integrate.test.ts` (clean, off, fail, missing verdict, conflict then redo, checked-out branch, no retry after restart, target unchanged) and `api/task-review-route.test.ts`

## 3. CLI
- [x] 3.1 `cli/project.ts`, `cli/index.ts`: `--auto-integrate`, `project auto-integrate` and help; proof in `cli/project.test.ts`
- [x] 3.2 `cli/index.ts`: review outcome in text and `--json`; proof in `cli/cli.test.ts`

## 4. Web UI
- [x] 4.1 `web/src/api.ts`, `web/src/projects.ts`: setting calls, registration field and `autoIntegration` parsing; proof in `web/test/api.test.ts` and `web/test/project-registration.test.ts`
- [x] 4.2 `web/src/shell.tsx`: registration checkbox; proof in `web/test/project-registration.test.ts`
- [x] 4.3 New `web/src/auto-integrate.ts`, used by `web/src/settings-view.tsx`: Settings control with the passkey prompt (`web/src/phone.ts`) and error states; proof in a new `web/test/auto-integrate.test.ts`
- [x] 4.4 `web/src/main.tsx`, `web/src/approvals-view.ts`: confirmation and result text on Reviews and the task page; proof in `web/test/review-workflow.test.ts`
- [x] 4.5 `web/src/project-detail-model.ts`, `web/src/activity-timeline.ts`: label automatic integrations and setting changes; proof in `web/test/project-detail-model.test.ts`
- [x] 4.6 Check in a real browser: create with the option, change it in Settings, pass a clean task and a conflicting one

## 5. TUI
- [x] 5.1 `tui/workspace/forms.ts`, `client.ts`, `app.ts`: field in both project forms; proof in `tui/workspace/flows.test.ts`
- [x] 5.2 `tui/workspace/tables.ts`, `client.ts`, `keymap.ts`, `app.ts`: Settings › Setup row and toggle key; proof in `tui/workspace/keys.test.ts` and `flows.test.ts`
- [x] 5.3 `tui/workspace/app.ts`: approval confirmation and result; proof in `tui/workspace/conflict-redo.test.ts`

## 6. Docs
- [x] 6.1 Website (`website` branch), `site/src/content/docs/docs/`: add an automatic integration section to `first-project-step-by-step.mdx`; update `commands.md`, `first-10-minutes.mdx`, `safety.md`, `faq.md` and `troubleshooting.mdx`; check every UI string against the source; `npm run check` in `site/`
- [x] 6.2 Wiki: the same content on the matching GitHub wiki pages; proof: compare each page with the website text
- [x] 6.3 `docs/user/TASKS-PROJECTS-AND-OPENSPEC.md`: describe the option; confirm the wording in `readiness/index.ts` refers only to the target branch; proof: UI strings grepped against the source
- [x] 6.4 Publish the website and wiki pages before archiving; proof: both live URLs recorded here

## 7. Close
- [x] 7.1 `npm run typecheck`, `npm run lint`, full `npm test` (migration)
- [x] 7.2 `openspec validate auto-integrate --strict`
- [x] 7.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md

Published: https://devweft.pages.dev/docs/first-project-step-by-step/ (website 3eb9f200) and https://github.com/saddam0509/DevWeft/wiki/Your-First-Project (wiki bea1f32). Evidence and deviations: docs/research/evidence/auto-integrate-2027-01-02.md.
