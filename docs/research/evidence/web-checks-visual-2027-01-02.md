# Web visual check of the 0.1.6–0.1.7 screens (2027-01-02)

Windows 11, Node 24.19, `dev` at 76150b21, source build in a Chromium-based embedded browser. Data: `scripts/demo/seed.ts` plus sample `task_runs` rows written through the Store, a sample `package.json` and a cached update answer for 0.1.8. No worker or model ran.

## Passed
- Settings → Automatic checks: empty state, Detect checks (3 found), AI review toggle, Save and confirm.
- Evidence tab: newest run first, passed, failed and timed-out outcomes, expandable output and AI review.
- Connections → Models → Check results by model: 3 tasks, 33%, 1.0 average retries, matching the sample.
- Update banner: text, links and Dismiss; wraps cleanly at 390 px.

## Findings
1. After removing every check, Save and confirm is disabled, so confirmed checks cannot be turned off in the web UI. The store accepts an empty list (`project-checks.ts`).
2. A long unbroken output line runs past the run card (`task-runs.ts`).
3. The rows and buttons on the Automatic checks card have almost no spacing.
4. The living `web-ui` scenario "Blocked by checks" asks for Retry and Edit checks; the UI offers Release hold, which the controller refuses. Covered by `resume-after-checks-failed`.

## Seen in code, not reproduced
- A worker that exits cleanly with commits and no `task_complete` goes to review without checks (`applyAttemptExit`, ORC-15).
- `modelReport` groups by the task's chosen model, so tasks dispatched by the scheduler appear as `unknown`.

Not checked: light theme, phone layout of the checks card and Evidence tab, failed AI review line, empty run list.
