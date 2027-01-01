## 1. Gate script
- [x] 1.1 `scripts/ops/worker-gate.ts`: runner, changed-file detection, typecheck/lint/boundaries/openspec/tests checks; test `scripts/ops/worker-gate.test.ts` with a fixture repo.
- [x] 1.2 Allowed-files, docs UI-string (with allow-list) and route-registration checks; fixture tests for each failure.
- [x] 1.3 Secret scan via the leak-guard export; report check (`Skills applied:`).
- [x] 1.4 Browser smoke (temporary controller, Playwright Chromium, each section, console errors fail); Linux only.
## 2. Wiring
- [x] 2.1 Watchdog runs the gate once per new WORKER-REPORT.md and messages the summary; watchdog tests.
- [x] 2.2 CI job `worker-gate` in `.github/workflows/ci.yml` on push to dev (no allowed-files check).
## 3. Docs and close
- [ ] 3.1 WORKER-PROCEDURE (run the gate before reporting) and ARCHITECT-HANDOVER (gate summary messages).
- [ ] 3.2 `openspec validate worker-gate --strict`; PROJECT-STATUS.md and SESSION-HANDOVER.md.
