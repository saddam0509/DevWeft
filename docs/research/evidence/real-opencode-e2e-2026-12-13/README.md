# Real OpenCode end-to-end run (2026-12-13)

**Authorisation:** owner, 2026-12-13: "Use opencode to test the solution. Create a dummy project with devweft solution."
**Route:** `omniroute/coding-free-fallback` only (free route; no paid credits).
**Platform:** Ubuntu Linux, L1 bubblewrap sandbox. No macOS or Windows claim.
**Binary:** SEA built from `docs/foundation` at `041a7d0`.

## Setup

- **Scratch home:** `DEVWEFT_HOME=~/.local/opt/devweft-review/devweft-home-real2`, mode 0700, separate from the owner's install.
- **Runner:** `allowedRunners = ["omniroute/coding-free-fallback"]`, plus a reviewed overlay entry (access `free-tier`, cost 0/0, file mode 0600). Doctor: `reviewed-overlay: ok`.
- **Dummy project:** `~/.local/opt/devweft-review/real-demo`, a minimal ESM package with `add()` and one `node:test` case.
- **Task:** "Add a multiply(a, b) function to math.js, export it, and add a node:test case for it in math.test.js"; acceptance "npm test passes with a multiply test; add() is unchanged".

## Result: PASS (after two P0 fixes)

> **Correction (later the same day):** this PASS was overstated. The four-agent run below showed that agents were never given their task contract (R-C02). `mult-1` and `sub-1` succeeded because the agent guessed the work from the task id and earlier commits. Gate C is supported only by the concurrent re-run below.

Final run (task `mult-1`), from controller events:

```
draft → ready → leased (eligible:omniroute/coding-free-fallback, attempt 1) → running
attempt-launched token 1
running → awaiting-review              (agent called the DevWeft MCP tool task_complete)
attempt-exited code 0 completed
awaiting-review → reviewed             (devweft task review mult-1)
reviewed → approved-merge REFUSED      (protected-approval-unavailable; ADR-028: owner merges with git)
```

- **One attempt:** one launch, no `lease-expiry` and no retry.
- **Agent diff:** commit `1ea4a53`, "feat: add multiply(a, b) to math.js (task mult-1)". It changed 2 files (+3/−1): `multiply` exported, `add()` untouched, plus one `multiply` test.
- **Tests:** `npm test` in the checkout passed 2/2. After the owner-style `git fetch` of the reviewed branch and `merge --ff-only`, `main` passed 2/2.
- **Containment:** every agent shell output was scanned for the controller's files and secrets (UI link, live-data file, API token, database, service password). None were visible. `ls` of the DevWeft home inside the sandbox showed only `checkouts/` and `runtime/`.

## Defects found by the real run (fixed before the final run)

### R-C01: task leases were never renewed (P0)

- **Symptom:** after the 60 s lease lifetime, the running task went `retryable` with reason `lease-expiry`. A second agent then launched into the same checkout while the first was still working.
- **Cause:** `store.renewLease()` had no caller. In addition, the production 1 s tick loop never ran the dispatcher's supervision (stall check), only at startup.
- **Fix:** `c9344b3`, then `914cb31`. Live, unstalled attempts renew their lease before every scheduler tick, and the real tick loop calls `dispatcher.supervise()`.
- **OpenSpec:** `live-attempt-lease-renewal` (archived).
- **Tests:** written first; they failed before the fix.

### R-M06: OpenCode ran outside the sandbox (P0 security)

- **Symptom:** the agent's file tools read paths the sandbox hides: the controller data folder (including the one-time UI link) and the DevWeft repository. The agent then used the user's global browser MCP to call the controller API with the link's token.
- **Cause:** OpenCode 2.4.x `opencode run` sends the run to the user's background OpenCode service unless `--standalone` is passed. That service runs outside the sandbox.
  - A replay of the captured sandbox arguments showed those paths are hidden inside the sandbox.
  - The service process shares the host mount namespace.
  - The writable OpenCode state folder also exposed `service.json`, the service URL and password.
- **Fix:** `b44cd92`. The OpenCode definition always passes `--standalone`. `maskedHomeFiles` covers `state/opencode/service.json` with an empty read-only file at L1/L2, and the start is refused if masking fails.
- **OpenSpec:** `opencode-sandbox-standalone` (archived).
- **Tests:** written first. The real-bubblewrap test failed with `SERVICE-LEAKED` before the fix.
- **Exposure:** limited to the disposable scratch controller. Its API token was deleted and the controller stopped; no owner credential was involved.

## Cleanup

- Every scratch controller was stopped by its own task or PID. Every agent process it started was confirmed gone (`pgrep` count 0).
- The scratch homes and the demo repository are kept for inspection. They are not committed.
- Raw agent logs are not committed because they contain scratch tokens.

## Follow-up run: toolchain inside the sandbox (R-L03)

- **Defect seen in the first run:** with the owner's Node.js installed by nvm under home, `npm test` failed inside L1 ("node: command not found"). The agent then ran the tests with a Node.js bundled in an unrelated desktop app.
- **Fix (`b8a05c5`):** the user-only setting `sandboxToolchainPaths` binds owner-chosen folders read-only at L1/L2. `devweft doctor` suggests them and never exposes anything itself.
- **Re-run (task `sub-1`, the same free route, only the nvm version folder exposed):** the agent ran plain `npm test` (3/3 pass), committed `f022d85`, and the task reached awaiting-review on its first attempt.
- **Remaining gap (R-L04):** the sandbox hides `~/.gitconfig`, so the agent had no git identity and passed `-c user.name=…` itself. DevWeft should provide a fixed worker identity.

## Several agents at once (R-C02 found and fixed)

**Setup:** same scratch home and free route, `maxWorkers = 3`, four tasks queued together. Each task asked for a different new file with specific behaviour (`divide.js` throwing on zero, `power.js` without `Math.pow`/`**`, `maxof.js` throwing on an empty array, `reverse.js`) and for `math.js` to stay unchanged.

**First run (`par-*`).** The concurrency mechanics passed:
- three sandboxes ran in parallel and the fourth waited `ready` for a free slot;
- one launch per task, no lease expiry or retry, all four exited `completed`;
- no processes were left behind.

**But no agent followed its task.** Each edited `math.js` with an invented variant (`max(a, b)` instead of `maxOf(list)`, `pow` instead of `power`). The trace showed why:
- the prompt was only "Work on task <id>";
- no MCP tool returns the objective; the agent's knowledge search was empty and its question went unanswered;
- so it inferred the work from branch names and earlier commits.

**Fix (R-C02, `100e989`):** `serve` passes each attempt its task contract as the prompt (objective, acceptance criteria, scope, expected tests, the `task_complete` step). A dispatch test failed before the fix (empty prompt). Archived `worker-task-prompt`.

**Re-run (`c-*`), same tasks, new ids:**
- Same concurrency pattern; no lease expiry or retry; about 80 seconds end to end.
- Every agent implemented exactly its contract and touched only its own two new files. `power` uses a loop; `maxOf` and `divide` throw as specified.
- All four commits are authored `DevWeft Worker <worker@devweft.invalid>`, so R-L04 is confirmed live.
- All four were reviewed (`devweft task review`) and merged one after another into the demo `main` with `git merge --no-ff`. There were no conflicts, and the combined `node --test` run passes 23/23.

**Not covered:** long tasks, tasks that touch the same files (conflict handling), and provider rate limits under heavier load.
