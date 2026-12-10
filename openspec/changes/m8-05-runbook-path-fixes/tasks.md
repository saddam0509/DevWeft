# Tasks: M8-05 runbook path fixes (GitHub #79)

## 1. Specification

- [x] 1.1 Create change `m8-05-runbook-path-fixes`: `proposal.md`,
  `design.md` (governing provider-eligibility requirement named in §0),
  delta specs for `provider-eligibility`, `provider-catalogue`, `cli`,
  `controller`; verify with
  `openspec validate m8-05-runbook-path-fixes --strict`

## 2. Rebuild evidence merge (item 1b)

- [x] 2.1 Failing-first: `packages/devweft/src/cli/candidates.test.ts` —
  reviewed file entry + runner listing with no stored snapshot/rows ⇒
  eligible under free-only; without the file entry ⇒ the four runbook
  reasons; file entry without `cost` (api-key) ⇒ `spend-unknown` stays;
  stored evidence wins over file values
- [x] 2.2 `buildCandidates` accepts `reviewOverlayEntries` and fills gaps
  (cost, limit.context, tool_call, overlay access/trains, listing source
  `overlay`) in `packages/devweft/src/cli/candidates.ts`
- [x] 2.3 `rebuildServeCandidates` + `ServeHandler` pass the startup-loaded
  entries through in `packages/devweft/src/cli/serve.ts`; `runServe`
  hands the loaded entries to the handler

## 3. End-to-end runbook test (item 1c)

- [x] 3.1 New test in `packages/devweft/src/cli/project-e2e.test.ts`:
  follow the runbook literally (real `config set allowedRunners
  '["local/fake-runner"]'`, owner-only reviewed overlay, fake `opencode`
  on PATH, `project add`, `task plan`; no snapshot file, no
  `catalogue refresh`); assert the worker commit lands on the task
  branch and `main` is unchanged; the M8-04 E2E keeps passing

## 4. `config set` JSON-array parsing (item 1a)

- [x] 4.1 Failing-first: `parseConfigValue` tests (JSON spelling parsed,
  comma form unchanged, malformed JSON refused) in
  `packages/devweft/src/cli/render.test.ts`
- [x] 4.2 `parseConfigValue` JSON-array branch in
  `packages/devweft/src/cli/render.ts`; CLI round-trip +
  doctor-no-`unmatched` check in `cli.test.ts`

## 5. Scheduler event de-duplication (item 2)

- [x] 5.1 Failing-first: `controller/scheduler.test.ts` — many ticks with
  unchanged reasons ⇒ exactly one `no-eligible-candidate`; changed
  reasons ⇒ a second; unblock then re-block ⇒ a third
- [x] 5.2 Per-task blocked-signature memory in
  `packages/devweft/src/controller/controller.ts` (emit on start/change,
  clear on lease or leaving the leasing phase)

## 6. `logs` one-shot exit (item 3)

- [x] 6.1 Failing-first: `cli/cli.test.ts` — against a live serve,
  `logs --events` and `logs --events --task <id>` print and exit 0;
  `logs --events -f` still follows
- [x] 6.2 Bounded one-shot event read in `cli/client.ts` +
  `cli/logs.ts` routing (`follow` decides streaming; `--events` without
  follow is one-shot); move the server-stopped interruption assertion to
  the `-f` form

## 6a. Correction 2: worker-exit lifecycle transition (relaunch loop)

- [x] 6a.1 Failing-first: controller `applyAttemptExit` tests in
  `controller/scheduler.test.ts` (silent completed ⇒ `retryable` +
  `exited-without-report` + lease released; MCP-reported ⇒ no second
  transition; crashed ⇒ `worker-loss`; stale/idempotent no-ops)
- [x] 6a.2 Failing-first: dispatcher tests in
  `cli/supervision-dispatch.test.ts` — silent exit ⇒ exactly one launch
  per attempt, attempt 2 with a new token, budget ⇒ `failed` + one
  escalation, no loop; `task_complete` ⇒ `awaiting-review`, no relaunch;
  crashed ⇒ `retryable`; runbook E2E asserts exactly attempts [1,2,3]
  then terminal `failed`
- [x] 6a.3 Fenced `Controller.applyAttemptExit` in
  `controller/controller.ts` + `types.ts`/`index.ts`; dispatcher's exit
  handler in `cli/serve.ts` applies it after `attempt-exited`;
  `dispatchOne` refuses `running` with no live attempt (dead attempt) —
  never relaunched under the same token; M8-04 `markRunning` no-op kept
- [x] 6a.4 Delta specs: worker-execution "Exit reasons map to
  task-lifecycle events" + task-lifecycle "Interruption and recovery
  transitions", each with the "Clean exit without completion report is
  worker loss" scenario; design §3a names the governing requirements

## 7. Checks

- [x] 7.1 `npx tsc --noEmit -p .` 0 errors; `npm run lint` clean;
  `npm run check` green (also `CI=true`);
  `openspec validate m8-05-runbook-path-fixes --strict` green

## 8. Integration

- [ ] Lead architect reviews, archives and updates status
