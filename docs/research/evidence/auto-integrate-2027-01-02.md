# Automatic integration (2027-01-02)

Windows 11, Node 24.19. Implemented directly by the owner-directed lead. Each change had an independent static review of its diff.

## auto-integrate

- Typecheck, lint and the boundary check pass. Web suite, `api`, `readiness` and the touched `cli` and `store` tests: 1469 pass, 18 fail. The failures are existing Windows cases (symlinks, file permissions, temp cleanup, one timeout under parallel load). All workspace TUI tests pass.
- Browser, disposable home with seeded tasks: registered a project with the option (kept after a refusal, cleared on reopening); turned it on in Settings and saw it survive a reload; passed a clean task on Reviews and on the task page; a conflict kept the pass and offered Redo and Reject; a checked-out `ai/integration` kept the reason on the task page; both activity views labelled the integration automatic.
- Review found no blocker. Fixed: the refusal reason on the task page now survives the reload, and the TUI footer shows the toggle hint.
- Deviations: the CLI review test is in `cli/task-lifecycle.test.ts`; the review outcome is proven in `cli/serve-auto-integrate.test.ts`; `log-line.ts` was also updated. `devweft tui --classic` sends `skipAutoIntegrate` so its unchanged confirmation never integrates. The full suite runs in CI.
- Not verified: a real passkey on a phone, the TUI by hand, a live worker run on Linux. `site/scripts/check-links.mjs` does not run on Windows; `astro build` passed.

## pinned-review-and-undo

- Typecheck, lint and the boundary check pass. Web, workspace TUI, `checkout`, `specsync`, `store` and the touched `cli` and `controller` tests: 1459 pass. Eight migration failures from that run were fixed and rerun. The rest are existing Windows cases (symlinks, signals, line endings, temp cleanup, timeouts under load).
- Browser, disposable home: a pass on Reviews and on the task page showed the pinned commit; moving the branch gave the stale notice and reloaded the diff, and the second pass integrated. The merge confirmation listed the commit and tasks and merged. Undo worked on both surfaces, a refusal was shown, and Activity recorded it.
- Review found no blocker. Fixed: an undo interrupted after its revert is finished at startup and before a merge; the TUI diff tab shows the pinned diff; a finished untick clears its pending flag; a line another task completed stays ticked; a stale pinned diff is dropped; no merge is offered without a preview commit.
- Known limits: a dependent that has left `draft` blocks undo, as specified, even if it never ran. Adjacent checkbox edits in `tasks.md` can make an undo conflict.
- Deviations: the reviewed commit lives in a `review_pins` table, because older partial schemas have no `reviews` table. Proofs are in `checkout/revert.test.ts`, `controller/undo-integration.test.ts`, `cli/serve-undo-integration.test.ts`, `cli/task-lifecycle.test.ts` and `web/test/auto-integrate.test.ts`. The full suite runs in CI.
- Not verified: a real passkey on a phone, the TUI by hand, a live worker run on Linux.
