# Automatic checks follow-ups (2027-01-02)

Windows 11, Node 24.19, OpenCode 2.7.0. Covers `resume-after-checks-failed`, `checks-ui-fixes` and `acceptance-gate-gaps`.

## Local tests
- Typecheck, lint and the boundary check pass. Web suite: 1043 pass, 0 fail before the UI fixes were merged; the 15 checks-card and run-record tests pass after.
- `store`, `cli`, `mcp` and `controller` suites: 1020 pass, 23 fail. The failures are in symlink, file-permission, signal, socket, tmux and temp-cleanup cases on Windows; none is in the new tests.
- CI run 53294998811 on `dev` (889c9064), including the full suite, passed. It predates the merge of the web-only `checks-ui-fixes`.

## Browser
Source build with the `scripts/demo/seed.ts` data and sample run rows. No worker ran.
- A task blocked with `checks-failed` shows **Blocked by automatic checks**, the failing check and its output, **Resume task** and **Edit checks**, and no Release hold. A task blocked for another reason still offers Release hold.
- **Edit checks** opens Settings scrolled to the Automatic checks card.
- Resuming with a note returns the task to Ready; the Activity tab shows the note with the failed check.
- Resume from the task list menu works without a note.
- A simulated 409 keeps the server message visible. A resume made from the CLI while the dialog was open refreshed the page.
- Removing every check and pressing **Turn off checks** shows `Automatic checks are off.` and disables saving.
- Long output lines wrap on the Overview and Evidence tabs. No horizontal overflow at 390 px.
- **Check results by model** shows the model recorded on the run.

## Router provider block on OpenCode 2.7
`opencodeRouterProvider` and `opencode27Config` produced a config file, and `opencode run --standalone --model devweft/coding` ran with the arguments DevWeft uses, in an empty home. A loopback stand-in for the router received `/v1/chat/completions` for model `coding` with the bearer token, the `x-devweft-data: no-training` header and 11 tools. OpenCode printed the reply and exited 0.

## Not verified
- A full task through the real router and a real model, and the new exit path with a real worker (live runs belong on Linux).
- The TUI resume keys by hand; covered by automated tests only.
- Read-only sessions in the browser; covered by automated tests only.
