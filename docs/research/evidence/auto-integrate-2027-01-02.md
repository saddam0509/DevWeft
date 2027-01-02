# Automatic integration (2027-01-02)

Windows 11, Node 24.19. Implemented directly by the owner-directed lead. Each change had an independent static review of its diff.

## auto-integrate

- Typecheck, lint and the boundary check pass. Web suite, `api`, `readiness` and the touched `cli` and `store` tests: 1469 pass, 18 fail. The failures are existing Windows cases (symlinks, file permissions, temp cleanup, one timeout under parallel load). All workspace TUI tests pass.
- Browser, disposable home with seeded tasks: registered a project with the option (kept after a refusal, cleared on reopening); turned it on in Settings and saw it survive a reload; passed a clean task on Reviews and on the task page; a conflict kept the pass and offered Redo and Reject; a checked-out `ai/integration` kept the reason on the task page; both activity views labelled the integration automatic.
- Review found no blocker. Fixed: the refusal reason on the task page now survives the reload, and the TUI footer shows the toggle hint.
- Deviations: the CLI review test is in `cli/task-lifecycle.test.ts`; the review outcome is proven in `cli/serve-auto-integrate.test.ts`; `log-line.ts` was also updated. `devweft tui --classic` sends `skipAutoIntegrate` so its unchanged confirmation never integrates. The full suite runs in CI.
- Not verified: a real passkey on a phone, the TUI by hand, a live worker run on Linux. `site/scripts/check-links.mjs` does not run on Windows; `astro build` passed.
