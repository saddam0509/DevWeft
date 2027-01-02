# Tasks: full-auto-integrate

Depends on `pinned-review-and-undo`, and on `acceptance-gate-gaps` and `resume-after-checks-failed` being archived. Paths are under `packages/devweft/src/`; `web/` means `packages/web/`.

## 0. Approval
- [ ] 0.1 Apply the approved text from `amendments.md` to ADR-028, ADR-046, `docs/decisions/README.md`, `docs/requirements/PRD.md` and `docs/architecture/EXECUTION.md`; proof: owner approval recorded in `design.md`

## 1. Foundations
- [ ] 1.1 `store/store.ts`, `store/types.ts`: migration for mode, opt-out and `auto_evaluations`; proof in `store/migrations.test.ts` and a new `store/auto-evaluations.test.ts`
- [ ] 1.2 `cli/serve.ts`, `mcp/index.ts`: record sandbox level, backend and reported completion; proof in `cli/serve-attempt-exit.test.ts`
- [ ] 1.3 New `autointegrate/policy.ts`: protected paths and limits; proof in `autointegrate/policy.test.ts`
- [ ] 1.4 `checks/review.ts`: structured verdict, timeout and model separation; proof in `checks/review.test.ts`

## 2. Candidate merge
- [ ] 2.1 `checkout/merge.ts`: build, inspect and land a candidate; proof in `checkout/merge.test.ts`
- [ ] 2.2 New `autointegrate/retest.ts`: detached checkout, L1 checks, restore; proof in `autointegrate/retest.test.ts`
- [ ] 2.3 `vault/leak-guard.ts`: scan a given commit range; proof in `vault/leak-guard.test.ts`

## 3. Runner
- [ ] 3.1 New `autointegrate/runner.ts`: eligibility, ordering, one retry on a moved base, cancellation; proof with fakes in `autointegrate/runner.test.ts`
- [ ] 3.2 `controller/controller.ts`, `controller/types.ts`: record the policy pass and integration, and recovery; proof in `controller/integrate.test.ts`
- [ ] 3.3 `cli/serve.ts`: wire the runner, restart recovery, and lowering the mode on check changes and undo; proof in a new `cli/serve-full-auto.test.ts` with a fake reviewer and sandbox

## 4. API
- [ ] 4.1 `api/api.ts`, `cli/serve.ts`: modes, availability and creation; proof in `cli/serve-auto-integrate.test.ts` and `cli/serve-project-create.test.ts`
- [ ] 4.2 `api/api.ts`, `cli/serve.ts`, `controller/controller.ts`: opt-out routes, inheritance, task view and merge preview; proof in `cli/serve-full-auto.test.ts` and `api/phone-routes.test.ts`

## 5. Interfaces
- [ ] 5.1 `cli/project.ts`, `cli/index.ts`: mode and opt-out commands; proof in `cli/project.test.ts` and `cli/cli.test.ts`
- [ ] 5.2 `web/src/auto-integrate.ts`, `api.ts`, `projects.ts`, `shell.tsx`, `settings-view.tsx`: mode choice; proof in `web/test/auto-integrate.test.ts`
- [ ] 5.3 `web/src/main.tsx`, `approvals-view.ts`, `task-page.tsx`, `task-runs.ts`, `merge-step.tsx`: status, opt-out and merge preview; proof in `web/test/review-workflow.test.ts` and a real browser
- [ ] 5.4 `tui/workspace/forms.ts`, `client.ts`, `app.ts`, `keymap.ts`, `render.ts`: mode, status and opt-out; proof in `tui/workspace/flows.test.ts` and `keys.test.ts`

## 6. Docs
- [ ] 6.1 Website (`website` branch): new page `automatic-integration.mdx` in `site/src/content/docs/docs/`; update `automatic-checks.mdx`, `first-project-step-by-step.mdx`, `commands.md`, `safety.md`, `faq.md` and `troubleshooting.mdx`; check UI strings against the source; `npm run check` in `site/`
- [ ] 6.2 Wiki: the new page and the same updates; proof: compare with the website text
- [ ] 6.3 `docs/user/TASKS-PROJECTS-AND-OPENSPEC.md`: describe the modes; publish website and wiki before archiving; proof: live URLs recorded here

## 7. Close
- [ ] 7.1 `npm run typecheck`, `npm run lint`, full `npm run check`
- [ ] 7.2 One live run on Linux with a free model and a disposable project; record the result here
- [ ] 7.3 `openspec validate full-auto-integrate --strict`
- [ ] 7.4 Update PROJECT-STATUS.md and SESSION-HANDOVER.md
