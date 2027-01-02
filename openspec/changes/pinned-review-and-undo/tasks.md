# Tasks: pinned-review-and-undo

Depends on `auto-integrate`. Paths are under `packages/devweft/src/`; `web/` means `packages/web/`.

## 1. Pinning
- [ ] 1.1 `store/store.ts`, `store/types.ts`: migration for `head_sha` on `task_runs` and `reviews`; proof in `store/migrations.test.ts` and `store/reviews.test.ts`
- [ ] 1.2 `cli/serve.ts` `acceptanceSeam`: record the tested commit; proof in `cli/serve-acceptance.test.ts`
- [ ] 1.3 `checkout/diff.ts`, `api/api.ts`: pinned diff; proof in `checkout/diff.test.ts`
- [ ] 1.4 `checkout/merge.ts`, `controller/controller.ts`, `cli/serve.ts`: pinned review and integration; proof in `checkout/merge.test.ts` and `cli/serve-auto-integrate.test.ts`
- [ ] 1.5 `checkout/merge-integration.ts`, `api/api.ts`, `cli/serve.ts`: merge preview and `expectedSha`; proof in `checkout/merge-integration.test.ts` and `cli/serve-approve-merge.test.ts`

## 2. Undo
- [ ] 2.1 New `checkout/revert.ts`: plumbing revert and crash recovery; proof in a new `checkout/revert.test.ts`
- [ ] 2.2 `controller/controller.ts`, `controller/types.ts`: gated `integrated`→`rejected` and refusals; proof in a new `controller/undo-integration.test.ts`
- [ ] 2.3 `specsync/index.ts`: pending untick; proof in `specsync/index.test.ts`
- [ ] 2.4 `api/api.ts`, `api/phone.ts`, `cli/serve.ts`: undo route; proof in a new `cli/serve-undo-integration.test.ts` and `api/phone-routes.test.ts`

## 3. Interfaces
- [ ] 3.1 `cli/index.ts`: `--pinned`, `--sha`, `undo-integration`; proof in `cli/cli.test.ts`
- [ ] 3.2 `web/src/api.ts`, `main.tsx`, `approvals-view.ts`, `task-page.tsx`, `merge-step.tsx`, `phone.ts`: pinning and undo; proof in `web/test/review-workflow.test.ts` and a real browser
- [ ] 3.3 `tui/workspace/client.ts`, `app.ts`, `keymap.ts`: pinning and undo; proof in `tui/workspace/flows.test.ts` and `keys.test.ts`

## 4. Docs
- [ ] 4.1 Website (`website` branch): add pinning and undo to `first-project-step-by-step.mdx`, `commands.md`, `safety.md` and `troubleshooting.mdx`; check UI strings against the source; `npm run check` in `site/`
- [ ] 4.2 Wiki: the same content on the matching pages; proof: compare with the website text
- [ ] 4.3 `docs/user/TASKS-PROJECTS-AND-OPENSPEC.md`: add the undo edge; publish website and wiki before archiving; proof: live URLs recorded here

## 5. Close
- [ ] 5.1 `npm run typecheck`, `npm run lint`, full `npm test` (migration)
- [ ] 5.2 `openspec validate pinned-review-and-undo --strict`
- [ ] 5.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md
