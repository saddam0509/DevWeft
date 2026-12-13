# R-K16 rerun after R-H14 (2026-12-14)

Question: after R-H14 (prompt tells workers to call `task.notes`; `task_complete` deferred while notes are undelivered), does a real OpenCode worker on `omniroute/coding-free-fallback` act on a note posted mid-run?

## Environment

- Binary `dist/devweft` built from 8de586e, sha256 `fbd176dcba0d4e66f184481f2a0fce96e887a13e36a95dddcab08e3820cb7dbb`. L1 bubblewrap sandbox. Node v24.21.0.
- Own scratch `DEVWEFT_HOME` (0700, session scratchpad) exported for every command; own controller on loopback (ports 35073, then 44639 after restart). The owner's controller and `devweft-home-real2` were not touched. No OpenCode/OmniRoute/DSH config changes.
- Setup identical to R-K15 (README.md there): `config set allowedRunners`, `config set sandboxToolchainPaths`, `serve`, `overlay add omniroute/coding-free-fallback --access free-tier ... --yes`, scratch overlay `"trainsOnPrompts": false` (unverified claim, scratch only) + controller restart, `project add demo <repo>`, `onboard --project demo skip`, `task plan --project demo --id rN ...`.
- Note posting: `POST /v1/tasks/<id>/notes` `{"text": ...}` with the bearer token read from `<config>/api-token` (never printed), `Host: 127.0.0.1:<port>`. 201 returned.
- Disposable repo: `package.json` (`node --test`), `math.js`, `math.test.js`.
- Route quota: no quota or provider errors. 2 real tasks, one attempt each.

## R1 (mid-run note): PASS (second task, r2)

First task r1 was a QA timing error, not a product result: my poll loop used a wrong CLI flag, so the note was posted about 69 s after planning, after r1 had already reached `awaiting-review`. r1 is recorded below as a side observation. The valid R1 run is task `r2`.

- Objective: `stats2.js` with mean, median, mode, variance (null on empty) plus tests, run `npm test` after each function, commit when green.
- Timeline (host local time 02:10-02:12): plan 02:10:43.45; `running` seen 02:10:44.40; note POSTed 02:10:44.41 (201), i.e. about 1 s after running; worker's first `task_notes` call about 9.5 s after the note; `awaiting-review` 02:11:58.97. Total running time about 75 s.
- Events (`rk16-events.txt`, ids 12-22): `operator-note 17` (noteId `dc9a184c...`), `operator-note-delivered 19 {"attemptId":"r2-1"}`, then `transition running -> awaiting-review`, `review-queued`. No `completion-deferred` event.
- Delivery path: the worker called `tools.devweft.task_notes()` itself. Trace (`rk16-tool-traces.txt`): the third tool call after reading files, `search({query:"devweft task notes complete"})` then `const notes = await tools.devweft.task_notes()`, returned `{"notes":[{"noteId":"dc9a184ca6aaaf8e","text":"Owner note: also add a README.md line 'Steered by owner'", ...}]}`. A second `task_notes` call later returned `{"notes":[]}` (already delivered), then the final call combined `task_notes()` and `task_complete()` and got `{"status":"awaiting-review"}`.
- Conversation (`rk16-r2-conversation.json`): note entry `delivered:true`.
- Diff (`rk16-r2-branch-diff.patch`): `README.md` added with `Steered by owner`; commit `Add README with owner note` is the last commit before completion. Worker made 5 commits (mean, median, mode, variance, README); `npm test` passed.
- Result: note delivered and README line in the final diff. PASS.
- Observation: the worker saw the note at about 9.5 s but did the README last (about 70 s), after finishing all four functions. It then re-polled just before `task_complete`. The deferral path was not needed because the note was already marked delivered.

## r1 side observation (note posted after completion)

- r1 (stats.js with mean/median) ran about 31 s, one attempt. The worker called `task_notes` 5 times (after reading files, after writing, after tests, after commit, and around `task_complete`) and always got `{"notes":[]}`. It called `task_complete` and got `awaiting-review`.
- The late note (posted while r1 was `awaiting-review`) stayed `delivered:false` (`rk16-r1-conversation.json`), as expected: no worker was running. That is an operator-UX point: a note on a task that is not running is stored but never reaches a worker unless the task is resumed.
- It does confirm the R-H14 prompt change works: unlike R-K15 s2 (no polling at all), both workers polled repeatedly and found the `task.notes` tool via `search`.

## R2 (late note, deferral path): NOT RUN

The 2-real-task budget was used (r1 mistimed, r2 valid). The `completion-deferred` event and the deferred `task_complete` path therefore remain unverified end to end with a real worker. Both workers finish in 30-75 s, so a post-commit/pre-complete window is only a few seconds wide and needs a longer objective or an in-process test.

## Findings

- F1 (positive): R-H14 prompt change makes a real free-route worker poll `task.notes` 3-6 times per run (versus 0 in R-K15). A mid-run note was pulled within about 9.5 s and acted on.
- F2 (minor): the worker deferred the instruction to the very end of its work. Acceptable, but a note that conflicts with already-written work is picked up only on the next poll.
- F3: the deferral path (`completion-deferred`) has no real-worker evidence yet (R2 not run).
- F4 (operator): a note posted to a task already in `awaiting-review` is never delivered; the CLI/API returns 201 without warning.
- Not seen this run: R-K15 F1 (exit 0 without `task_complete`); both tasks called `task_complete` themselves.

## Not covered

R2 deferral with a real worker; note redelivery across a crashed attempt (R-K15 F2); the UI composer (API only); merging the branches; the `trainsOnPrompts` attestation (scratch claim).

## Processes

One controller started at port 35073 (stopped by PID), restarted at 44639 (stopped by PID at end, verified gone). OpenCode worker processes exited by themselves (`attempt-exited code 0` for r1 and r2). No `pkill`.

## Files

`rk16-events.txt`, `rk16-r1-conversation.json`, `rk16-r2-conversation.json`, `rk16-r2-branch-diff.patch` (README and stats2.js), `rk16-tool-traces.txt` (tool name, redacted argument excerpt, output excerpt; no raw logs).
