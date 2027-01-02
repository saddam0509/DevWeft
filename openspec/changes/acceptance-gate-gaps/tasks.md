## 1. Unreported exits
- [ ] 1.1 `cli/serve.ts` exit handler: run the acceptance seam, handle each outcome, keep the lease; proof in `cli/serve-attempt-exit.test.ts`

## 2. Agent and model
- [ ] 2.1 `store/store.ts`, `store/types.ts`: migration 39 and report grouping; update schema pins; proof in store tests
- [ ] 2.2 `mcp/index.ts`, `cli/serve.ts`, `api/api.ts`: pass and expose agent and model; proof in `cli/serve-acceptance.test.ts` and `cli/serve-attempt-exit.test.ts`

## 3. Docs
- [ ] 3.1 Website (`website` branch) `automatic-checks.mdx` and the matching wiki page: checks for unreported work and model grouping; publish before archiving

## 4. Close
- [ ] 4.1 `npm run typecheck`, `npm run lint`, full `npm test` (migration)
- [ ] 4.2 `openspec validate acceptance-gate-gaps --strict`
- [ ] 4.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md
