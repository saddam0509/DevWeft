# R-K15: real OpenCode steering end-to-end (2026-12-14)

Question: does a real OpenCode worker on the free route `omniroute/coding-free-fallback` act on an owner steering note (R-H13)?

## Environment

- Platform: Ubuntu Linux, L1 bubblewrap sandbox. Disposable git repo (`package.json` with `"test": "node --test"`, `math.js` with `add`, `math.test.js`).
- Binary: `~/.local/opt/devweft-review/bin/devweft`, built from 4f7e626 (contains R-H13). `sha256sum -c SHA256SUMS`: OK (`8583c334...`). Repo HEAD during the run: 9489922.
- Own scratch `DEVWEFT_HOME` (mode 0700, under the session scratchpad) exported for every command. Own controller on an ephemeral loopback port; the owner's controller and `devweft-home-real2` were not touched.
- Route: only `omniroute/coding-free-fallback`, using the owner's existing OpenCode sign-in. No OpenCode, OmniRoute or DSH config was changed. No quota errors.
- Setup (same method as the 2026-12-13 run):
  - `devweft config set allowedRunners '["omniroute/coding-free-fallback"]'`
  - `devweft config set sandboxToolchainPaths '["<nvm node version folder>"]'`
  - `devweft serve` (background), then `devweft overlay add omniroute/coding-free-fallback --access free-tier --cost-input 0 --cost-output 0 --context 128000 --tools --evidence ... --yes`
  - `devweft project add demo <repo>`, then `devweft task plan --project demo --id sN --title ... --objective ... --acceptance ...`
- Scratch attestation: tasks stayed `ready` with `no-eligible-candidate: training-consent-missing` until I set `"trainsOnPrompts": false` in the scratch `reviewed-overlay.json` (documented in the 0.1/0.2 runbooks) and restarted my controller (the overlay is read at start). That is a claim about the owner's route that I did not verify; it applies to this scratch home only.
- Posting a note: there is no CLI command. `POST /v1/tasks/<id>/notes` with `{"text": ...}`, the same bearer token the CLI reads from `<config>/api-token` (never printed) and `Host: 127.0.0.1:<port>`. Returned 201 with a `noteId`.

## S1: prompt delivery. PASS

- `task plan` printed `s1 draft (not yet scheduled)`. The note was posted 11 ms later (01:55:49), while the task was `draft` and before the scheduler moved it to `ready`. It sat undelivered (`delivered:false`, `s1-conversation` first read) while no candidate was eligible (the consent issue above), then the controller restarted.
- Events (`events.txt`): `ready -> leased` shortly after the 01:56:51 controller restart, `leased -> running`, then `operator-note-delivered {noteId:84ee01a2..., attemptId:"s1-1"}` immediately before `attempt-launched` (attempt 1).
- Final `GET /v1/tasks/s1/conversation`: the note has `delivered:true` (`s1-conversation.json`).
- Task branch diff (`s1-branch-diff.patch`): `divide.js` exports `divide` and `safeDivide(a, b) { return b === 0 ? null : a / b; }`. `divide.test.js` tests `safeDivide(6, 3)` and `safeDivide(6, 0) === null`. `npm test` in the checkout: 5/5 pass. `math.js` unchanged.
- Timing: leased to awaiting-review about 51 s (attempt 1 about 32 s, attempt 2 about 16 s).
- Side finding F1 (not a steering failure): attempt 1 did the whole job (wrote the files, ran tests, committed) and exited code 0 without calling `task_complete`. The scheduler recorded `running -> retryable (exited-without-report)` and launched attempt 2. That attempt found the finished work, ran the tests, found `task_complete` via `search` and called it. The task reached `awaiting-review` on attempt 2. The retry was automatic; I did not retry anything. The note had been marked delivered on attempt 1, so attempt 2's prompt did not include it. It succeeded only because attempt 1's commit was already in the checkout. See F2.

## S2: mid-run pull. FINDING (worker never polled)

- `s2` objective: a `stats.js` with mean/median/mode/variance plus tests. The note was posted the moment the task showed `running` (01:58:13) and was stored (201). The note text: "add a README line 'Steered by owner'".
- Result: the note stayed `delivered:false` (`s2-conversation.json`). There is no `operator-note-delivered` event for s2 (`events.txt`). No README exists and the diff contains only `stats.js` and `stats.test.js` (`s2-branch-diff.patch`).
- The worker's complete tool trace (`s2-attempt-1-tools.txt`) shows 15 calls: reads, writes, edits, shell, `search`, `execute`. It never called `checkpoint` or `task.notes`. The only DevWeft tool call was `task_complete`, found via the `search` and `execute` code-mode interface. The task ran about 56 s (01:58:15 to 01:59:11), one attempt.
- Conclusion: a worker that is not told about notes does not poll them. The pull path (`task.notes`, `pendingNotes` in the checkpoint result) is not exercised by an unprompted worker. I did not test whether a worker that does call `task.notes` acts on it.

## Findings

- F1 (above): the worker exited 0 without `task_complete` once. This is unrelated to steering, but it cost an extra attempt.
- F2: a note that was delivered in attempt N is not repeated in attempt N+1's prompt (`filter(!delivered)` in `serve.ts`). If attempt 1 had been killed before committing, attempt 2 would lose the owner's instruction. I did not hit this case; it is read from the code and from the observed retry. Worth a test or a fix: re-include notes delivered to attempts that did not complete.
- F3 (the S2 finding): `buildTaskPrompt` tells workers only to call `task_complete`; it does not mention `task.notes` or `checkpoint`. Workers see DevWeft tools through `search` and `execute` and have no reason to look for them. Mid-run steering needs an explicit prompt instruction ("call task.notes before each step / before task_complete") or a forced check, for example refusing `task_complete` while undelivered notes exist.

## Cost, processes, cleanup

- Real tasks: 2 (s1 with 2 attempts, s2 with 1 attempt). No paid models.
- Processes started: one `devweft serve` (first controller stopped before the overlay restart; second controller stopped at the end, both by recorded PID). Each stop was verified; no leftover agent processes. No `pkill` used.
- Not covered: a worker that calls `task.notes` itself; notes posted to a task already running when the prompt included an explicit polling instruction; note redelivery across a crashed attempt; the UI composer (API only); `devweft task checkout` (not needed); merging the branches.
- Raw agent logs (`logs/tasks/*/N.log`) are not included. The `*-tools.txt` files are tool-name and argument excerpts with paths redacted.
