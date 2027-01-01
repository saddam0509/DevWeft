## 1. Checks
- [x] 1.1 `packages/devweft/src/checks/detect.ts`: propose commands from package.json, pytest, go, cargo, Makefile; unit tests per ecosystem.
- [x] 1.2 Store migration for per-project checks (commands, confirmedAt, timeoutMs, aiReview default false); `GET/PUT /v1/projects/:id/checks`, `GET /v1/projects/:id/checks/detect` (tests through `createApiServer`).
## 2. Gate
- [x] 2.1 Async `acceptance` seam in the MCP `task_complete` handler before `completeTask` (leak guard still runs inside it); sandbox run; refusal reason `checks-failed`; controller tests (pass, fail-then-pass, fail x3 → blocked, no checks).
- [x] 2.2 Retry: `task_complete` answers the running worker with "Checks failed:" (names, exit codes, output tail); failure counter per task; third failure → `blocked` `checks-failed`; tests.
- [x] 2.3 Store migration `task_runs` + API `GET /v1/tasks/:id/runs` (test through `createApiServer`); output masking test.
## 3. AI review and model report
- [ ] 3.1 Optional reviewer-role diff review (advisory, free-only respected); tests with a fake adapter.
- [ ] 3.2 Model report aggregate + `GET /v1/models/report`; tests.
## 4. UI
- [ ] 4.1 Web: Checks section in project settings (confirm/edit), run records on task detail, model report table; web tests. (Checks card and run records done 2027-01-02; model report table waits for 3.2.)
- [ ] 4.2 TUI: one run summary line on task detail with a key to expand the full run record; key listed in the TUI help/keymap; TUI tests.
## 5. Docs (owner rule: website + wiki)
- [ ] 5.1 Website (website branch): new page "Automatic checks before review"; update "Your first project, step by step", "Chat & spec explained", Troubleshooting (`checks-failed`); every UI string grep-checked; site build + link check.
- [ ] 5.2 Wiki: same pages; publish.
## 6. Close
- [ ] 6.1 `openspec validate task-acceptance-gate --strict`; PROJECT-STATUS.md and SESSION-HANDOVER.md.
