# Tasks

## 1. Doctor API

- [ ] 1.1 Add read-scope `GET /v1/doctor` in `packages/devweft/src/api/api.ts` (and serve wiring if needed) that returns `Platform.doctor()` JSON without mutating settings; verify with a focused API test (admitted 200 shape, unadmitted refused, no file/settings change)
- [ ] 1.2 Document `GET /v1/doctor` in `docs/architecture/UX-API-CONTRACTS.md` matching the response fields; verify the contract example matches the test fixture

## 2. Web Settings + doctor

- [ ] 2.1 Add Settings to `LIVE_SECTION_IDS` in `packages/web/src/sections.ts`, remove or stop using the settings coming-next fixture path; verify section helper tests / `isLiveSection('settings')`
- [ ] 2.2 Implement Settings view (new module under `packages/web/src/`) that loads discovery device summary + `GET /v1/doctor`, renders checks/outbound/paths with explicit empty/error/doctor-unavailable states and no repository-settings mutation controls; wire from `main.tsx` / shell / palette; verify web tests cover load, 404 doctor, and a11y labels
- [ ] 2.3 Update living delta expectations in web tests that assumed Settings was a placeholder; verify `npm test` (or package web test script) for settings/doctor passes

## 3. TUI setup walk

- [ ] 3.1 Add `--setup` to `packages/devweft/src/cli/tui.ts`: fetch discovery/vault/recipes/roles, project via `wizardStepsToTuiState`, print step results (404 → available after update), never print secrets; verify `cli/tui.test.ts` (or new setup walk test) covers success and 404 degradation
- [ ] 3.2 Wire palette `setup` action in TUI model/app to the same walk against the live client; verify a model/app test that selecting setup triggers the walk seam without secret leakage

## 4. Validation

- [ ] 4.1 Run `openspec validate m12-tui-setup-web-settings-doctor --strict` and fix any delta issues
- [ ] 4.2 Run targeted packages/devweft and packages/web tests for the touched suites; record pass counts in the finish report (do not edit PROJECT-STATUS / SESSION-HANDOVER — architect owns those after review)

## Workflow follow-up

- Architect archives after review, merges to `docs/foundation`, updates PROJECT-STATUS.md and SESSION-HANDOVER.md, finishes REVIEW, closes the GitHub issue if one is filed.
