## 1. Module boundaries

- [x] 1.1 Re-export the CLI's TUI helpers from `tui/pure.ts`; import them from there in `cli/tui.ts`.
- [x] 1.2 Re-export `createIdeationSeam` from `ideation/index.ts`; `cli/serve.ts` imports it there.
- [x] 1.3 `ideation/seam.ts` imports `api/index.ts` and `store/index.ts`.
- [x] 1.4 `ideation/ideation.test.ts` stops importing `controller/harness.ts`.
- [x] 1.5 `node scripts/check-boundaries.ts` exits 0.

## 2. Web UI labels

- [x] 2.1 `pagerTotalLabel` and its use in `Pager`; tests.
- [x] 2.2 Rename the first Projects tab to "All projects"; remove the R-H19 exception; update eyebrow tests.

## 3. Browser review fixes

- [x] 3.0a Seen in a browser on the seeded demo: the blocked-by-owner chip read "! !  On hold" (symbol twice). `blockedLabel` now returns "On hold"; the chip symbol stays. Test asserts no "! On hold".
- [x] 3.0b Seen in a browser at 760 px: the Tasks title column shrank to "Wi…". `.tasks-table .task-title` gets `min-width: 12rem` (reset on narrow screens).
- [x] 3.0c `logs -f resumes after controller restart` slept a fixed 1.2 s before reading events, so it failed under CPU load ("no events received"). It now waits for the first event, up to 15 s. Reproduced with 6 busy loops on a 2-core VM: failed before, passes after.

- [x] 3.0d Seen in a browser at 760 px: the Projects "Tasks" cell was clipped. It now shows the total on one line and each state as a no-wrap unit (`taskCounts()`), with smaller cell padding below 1100 px. Column is 152 px at 760 px. (The "Registered" column clip at 760 px is fixed in 3.0j.)
- [x] 3.0e Fixed-sleep races found by search under CPU load: `logs --task -f` and `logs --events -f` (cli.test.ts), `store/crash.test.ts` (kill before the writer committed), and five tests in `tui/app.test.ts`. Each now waits for the condition with a deadline. Assertions unchanged. Not changed (settle windows, not races): `execution.test.ts` 800 ms, `api.test.ts` 150 ms, `project-e2e.test.ts` 2 s, about 70 `tick()` calls in `tui/app.test.ts` not audited.
- [x] 3.0f Terminal (`devweft tui`) driven in a real pty against the seeded demo: the TUI opened about 3000 sockets to the controller in 3 s, took 2-14 s for the first frame and 15-19 s to quit. Cause: the stream replays stored events from id 0 and each task event started one list request. `createRefreshCoalescer` (150 ms window, one refresh per project) now batches them. After: 25 fds, first frame 2.3 s, quit 0.2-0.3 s. Unit test added in `cli/tui.test.ts`.
- [x] 3.0g Idle `devweft tui` in a real pty (140x40) wrote about 15-29 KB every second with nothing happening. Two causes. (1) The demo controller wrote one `attempt-refused` (`no-candidate`) event per second for a leased task with no candidate; the store held about 3350 copies and the TUI footer counter `received N` changed each second. `serve.ts` `recordRefusalOnce` now records each refusal once per lease token, attempt and reason (all six un-deduplicated refusal branches; the `running-without-live-attempt` one already did this). Behaviour change in the controller: a repeated identical refusal no longer adds an event. Test in `serve.test.ts` fails without the fix. (2) The header clock repainted the whole frame each second. `devweft tui` now passes `incrementalRendering: true` to Ink (opt-in in `renderTui`, so tests that read whole frames are unchanged). Idle after both: about 470 B/s. Screens after Tab, Esc, j and k matched the full-frame run in a terminal emulator (pyte), apart from the clock.
- [x] 3.0h Exit code 4 (`EXIT_UNREACHABLE`) seen when a second TUI started while one ran: the old build (`3d20758b`) exited 4 after 11-14 s in 3 of 3 runs, and `GET /v1/version` took 10-30 s during that time. With the request-storm fix (3.0f) 5 of 5 runs of the same test stayed up and the worst `/v1/version` was 0.48 s. So it was the same storm: the controller was too busy to answer `/v1/version` inside the 10 s client timeout. No separate change. Not proven for the very first occurrence, which was not captured.
- [x] 3.0i Same defect class, second path: a launch whose `backend.start()` throws (or whose socket bind fails, or whose executable is untrusted) kept the task leased. The serve loop retried it every second and wrote a new `attempt-refused` event each time. These four writes now go through `recordRefusalOnce` (token + attempt + reason). Test: `serve.test.ts` "a launch that keeps throwing records one refusal across repeated passes" (failed `5 !== 1` before the fix). The other tick writes were audited: role-blocking, stall, needs-input, provider-stop, scope-conflict, queue-reconciled and knowledge sync already dedupe or write only on a state change. A demo controller wrote 0 events in 20 s idle.
- [x] 3.0j Registered column at 760 px: between 721 and 1099 px each Projects row is now a card (label/value grid), so every column shows without sideways scroll. Seen in a browser at 760 px: before, the wrapper was 504 px and the table 674 px (Tasks, Registered and the action were cut off); after, scrollWidth equals clientWidth (504) and Registered ("6 days ago") shows. The wide table stays from 1100 px; the phone layout is unchanged. No automated test (CSS only).
- [x] 3.0k Refusal tests: `serve.test.ts` has tests for the socket-bind, untrusted-executable and outer-catch paths, plus `serve-dispatch-untrusted-repeat.test.ts`. The `checkout-failed` path also wrote one event per second; it now uses `recordRefusalOnce`. All five new tests fail on the old `serve.ts` and pass now. Controller behaviour change: a repeated identical checkout failure no longer adds an event.

## 4. Verify

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npm run web:test`.
- [x] 4.2 Focused devweft tests (ideation, cli, tui, controller) pass.
- [x] 4.3 `openspec validate --all --strict`.
