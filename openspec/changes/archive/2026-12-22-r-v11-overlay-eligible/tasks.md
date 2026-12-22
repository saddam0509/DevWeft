# R-V11 overlay-eligible - TASKS

- [x] Fix in `packages/devweft/src/cli/candidates.ts` (buildCandidates gateway-alias branch)
- [x] Add 3 new tests to `packages/devweft/src/cli/candidates.test.ts`:
  - (a) Gateway resolveRoute throws + reviewed overlay toolCall=true in allowedRunners → listed, listingSource 'overlay', eligible() passes, finite cost from the entry
  - (b) Gateway returns a paid/ineligible member → stays not-listed despite the overlay
  - (c) Overlay entry not in allowedRunners → no candidate
- [x] Add 401 gateway stub test in `packages/devweft/src/cli/recipe-apply-end-to-end.test.ts` (R-V11 Item 3b)
Deferred (not a task of this change): model list with no catalogue shows candidates with note (R-V11 item 4) - deferred by the architect to a follow-up task; not part of this change
- [x] All 57 existing tests pass (plus 3 new R-V11 tests)
- [x] `npm run typecheck` ✅
- [x] `node scripts/check-boundaries.ts` ✅

- [ ] Create OpenSpec change directory with proposal.md, design.md, spec.md, tasks.md
- [ ] Validate with `openspec validate --strict`
- [ ] Move root tasks.md notes into OpenSpec and delete root file