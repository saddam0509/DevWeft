# Design: M8-05 runbook path fixes (GitHub #79)

Traceability: PRD DW-003, DW-005, DW-006, DW-009, DW-023, DW-024; ADR-014,
ADR-017, ADR-018, ADR-020, ADR-021, ADR-031, ADR-036, ADR-038. EXECUTION.md
scenarios 8 and 9.

## 0. Which requirement governs item 1

The living **provider-eligibility** spec governs. Two of its requirements
already state the intended behaviour, and this change makes the product meet
them rather than changing their meaning:

- *"Reviewed local overlay file is user-level, owner-only and fail-closed"* —
  scenario *"Owner-only reviewed entry makes an allowed runner eligible"*:
  WHEN the owner-only file has a reviewed `local` entry with zero cost for a
  runner in `allowedRunners` THEN `eligible()` passes that candidate under
  free-only and the scheduler can lease to it. Today this held only on the
  M1-14 fallback path (no stored candidates at all); with `allowedRunners`
  set, the M2-08a rebuild always produces candidates, so the file merge
  never ran and the scenario failed in the real product.
- *"Controller candidates are built from stored evidence and ranked"* —
  *"Absent evidence SHALL stay absent, never inferred"*, and *"Live listing
  comes from the runner and the gateway"* — scenario *"Reviewed overlay
  entry still counts as listed"*: WHEN an allowed runner has a reviewed
  overlay entry and no runner listing THEN the candidate has listing
  evidence with source `overlay`. The rebuild already honours the listing
  half (stored overlay **rows**); it dropped the file's cost/limit/toolCall/
  access because rows carry none of those.

So the fix is plumbing, not policy: the startup-loaded reviewed entries
become one more evidence layer in the rebuild, filling only gaps. The delta
specs record this under provider-eligibility (MODIFIED with every existing
scenario copied verbatim) and provider-catalogue (the three-layer statement:
the reviewed file is an evidence layer the controller reads at startup).

## 1. `config set` JSON-array parsing (item 1a)

Root cause (verified empirically): `parseConfigValue` for `string-array`
keys splits on commas only. The runbook command
`config set allowedRunners '["local/fake-runner"]'` therefore stores the
single element `["local/fake-runner"]` (with brackets/quotes), while
`config get` renders it back as `["local/fake-runner"]` — indistinguishable
from correct. Doctor's `unmatched` and serve's unparseable key follow.

Fix in `cli/render.ts` `parseConfigValue` (the one place CLI strings become
typed config values; the file writer stays schema-validated):

- If the raw value, trimmed, starts with `[`, parse it as JSON. On success
  it must be an array of strings; each element is trimmed and empties
  dropped. On parse failure or a non-string-array shape, throw the existing
  invalid-value error (exit 1, nothing written).
- Otherwise keep today's comma-split behaviour exactly (hand-typed
  `a/b,c/d` values keep working; existing tests pin this).

`config get` already renders arrays as `a, b`; with the parse fix the
round-trip is faithful for both spellings. No schema or writer change.

## 2. Reviewed-overlay-file evidence in the rebuild (item 1b)

### Where the evidence flows

`runServe` already loads the file once at startup (`loadReviewedOverlay`,
fail-closed wholesale) and merges it into the M1-14 fallback candidates.
It will additionally pass the loaded entries (empty when absent/refused)
into the candidate pipeline:

- `rebuildServeCandidates(store, config, listing, gateway, overlayEntries?)`
  forwards them to `buildCandidates(..., { reviewOverlayEntries })`.
- `ServeHandler` stores the entries (constructor option, default none) and
  passes them on every `rebuildCandidates()` call, so account/catalogue
  rebuilds keep the file evidence consistently. The entries are read once
  at startup (runbook: "Restart `devweft serve` (the overlay is read once at
  startup)"); `catalogue refresh` still reloads rows from the file through
  the existing path.

### Merge semantics (fail-closed, gaps only)

In `buildCandidates`, a map from `provider/model` → reviewed entry is built
from the (already validated) entries. For each non-gateway `allowedRunners`
key, after `resolveCandidate` joins stored evidence:

- **Entry fields fill gaps:** if the stored catalogue entry lacks `cost`,
  take the reviewed entry's `cost` (when it states one); likewise
  `limit.context` and `tool_call` (only `true` — a reviewed `toolCall:
  false` never *removes* a stored `true`, and a stored `false` is never
  overwritten... actually: `tool_call` is filled only when the stored entry
  does not state it; the file's `true` is evidence, the file's `false` is
  also evidence and fills an absent field as `false`).
- **Overlay access fills gaps:** if no stored overlay row supplied an
  overlay, the candidate gets `{ access, trainsOnPrompts }` from the file
  entry. A stored row always wins over the file for the same key.
- **Listing:** the live `opencode models` listing at startup stays first
  (source `runner`); a reviewed file entry for the exact key counts as
  listing with source `overlay` when the runner listing does not list it
  (living spec scenario, already implemented for stored rows — extend the
  same rule to file entries).
- **Price class** is recomputed from the merged entry/overlay via the
  existing `priceClass` — a file entry with no `cost` and non-`local`
  access stays `unknown`, and free-only still refuses it. Access `local`
  with no cost is free by the existing rule. Nothing is inferred beyond
  what the owner wrote.

Gateway alias candidates (`omniroute/*`) do not take file evidence directly:
file entries for gateway members flow through the member evidence join
exactly like stored rows would, because `evidenceFor` gains the same gap
fill. (A `gateway: true` file entry is still refused wholesale by the
loader.) The M1-14 `mergeOverlayCandidates` fallback (used when the rebuild
yields no candidates at all, e.g. no `allowedRunners` pipeline) is
unchanged.

### What stays refused

- File absent → no file evidence (unchanged).
- File refused (not owner-only, malformed, missing review fields, unknown
  keys, `gateway: true`) → entries are `[]`, no evidence from the file at
  all, doctor still fails. The loader is the only gate; the merge code
  trusts its output.
- Entry without `cost` → price stays unknown unless access is `local`.
- Entry for a key not in `allowedRunners` → ignored by the rebuild
  (doctor reports it unmatched, as today).

## 3. Scheduler event de-duplication (item 2)

`leaseTask` in `controller/controller.ts` appends `no-eligible-candidate`
on every failed lease attempt. The controller will remember, per task id,
the last emitted blocked signature (`reasons.join(',')` +
`candidateCount`) in an in-memory map:

- Emit when there is no remembered signature for the task, or the signature
  changed.
- Clear the remembered signature when the task leases successfully, and
  when a tick's leasing phase does not evaluate the task at all (it left
  `ready`/`retryable`, or a cap withheld evaluation) — so blocking again
  later emits a fresh event.
- In-memory only, like `taskCtx`: a controller restart re-emits once per
  blocked task, which is correct (the blocked state "starts" for the new
  controller). No store schema change.

`TickResult.noEligible` is unchanged (the tick still reports the task);
only the event append is gated. The living controller scenario *"No
eligible candidate leaves the task ready with reasons recorded"* still
holds: the first blocked tick records the reasons.

## 3a. Correction 2: worker exits apply their lifecycle transition

Two living requirements govern this correction (the fix makes the product
meet them; it does not change their meaning):

- **worker-execution** *"Exit reasons map to task-lifecycle events"* — the
  controller SHALL apply exactly one matching task-lifecycle transition
  per worker exit, by reason. Today serve's exit handler appended only the
  `attempt-exited` event; a silent exit left the task `running` with no
  live process, and the dispatcher's `running` admission relaunched the
  same attempt under the same token every tick.
- **task-lifecycle** *"Interruption and recovery transitions"* — scenario
  *"running to retryable on worker loss"*: the worker dying while the
  lease is open (controller alive) moves the task to `retryable`, keeps
  the checkout, and the next lease carries a higher token with attempt+1;
  *"retryable to failed when retries are exhausted"* bounds the loop
  terminally.

Fix: a new fenced controller method, `applyAttemptExit({taskId, owner,
token, reason, stopReason?, reported?})`, called by the dispatcher's exit
handler after the existing `attempt-exited` event (no new event kind; the
lifecycle move is the normal `transition` event).

- **Fence/idempotency.** The method looks up the task and the live lease:
  a stale token, or a task that already left `running` for this token
  (`task_complete` → `awaiting-review`, checkpoint+stop → `checkpointed`
  were applied by the MCP path at call time), is a no-op returning the
  current row. A late exit never moves a task a newer attempt owns.
- **Mapping.** `completed` with nothing applied for this token is worker
  loss: `running→retryable`, reason `exited-without-report`, lease
  released at exit. `crashed` is worker loss (`worker-loss`). `killed`
  maps by stop reason (`limit-pause` → `running→ready` without consuming
  a retry; `controller-shutdown` → no transition now, restart
  reconciliation owns it). `limit` → `running→ready` without consuming a
  retry. `sandbox-unavailable` releases `leased→ready`. The `reported`
  flag is advisory evidence from the handle; the controller trusts the
  task state, so a false positive can never queue review by itself.
- **Lease released at exit** (not left to the expiry sweep): the next tick
  grants a new lease — strictly higher token, attempt+1 — with the
  existing tick cadence as the spacing. The sweep stays as the fallback
  for leases whose process vanished without an exit reaching us.
- **No relaunch of a dead attempt.** `dispatchOne` refuses a task still
  `running` with no live attempt under its lease (warn + return null):
  after the exit transition that state means the process vanished without
  an exit (restart/legacy), and launching again under the same token is
  exactly the loop. M8-04's intent is preserved: a `leased` task whose
  START failed (never reached `running`) still re-dispatches safely;
  `markRunning`'s no-op-when-running-under-the-same-lease is unchanged —
  it is safe because a dead attempt is never `running` anymore.

## 4. `logs` one-shot behaviour (item 3)

`runLogs` currently routes `follow || events` (no `--task`) into the SSE
follow forever. New contract:

- `follow` (`-f`/`--follow`) decides streaming, exactly as today:
  - no `--task`: SSE events follow with Last-Event-ID resume (unchanged);
  - `--task <id>`: local attempt-file follow (unchanged).
- Without follow:
  - `--task <id>` (with or without `--events`): read the task files once,
    print, exit 0 (today's file path; `--events` is ignored there as today).
  - `--events` (no `--task`): print the stored events snapshot once and
    exit 0. Unreachable controller keeps today's exit 4 (connect happens
    before streaming).
  - plain `logs` (no flags): unchanged local controller-file read, exit 0.

**Correction (architect review): the one-shot read ends on a deterministic
server marker, not an idle timer.** An idle-window heuristic (250 ms) can
silently cut a slow replay short under load and still exit 0. Instead the
SSE handler writes one named `replay-complete` event right after the
synchronous replay — `event: replay-complete`, `data: {"lastId": <last
replayed id or the resume id>}`, and **no `id:` line** — then continues
live streaming exactly as today. Named events are never delivered to
`EventSource.onmessage`, so the web UI (`packages/web/src/main.tsx`, the
only `onmessage` consumers) is unaffected; the TUI rides `followEvents`,
which ignores the marker (the parser recognizes it only through the
one-shot read's opt-in callback). The client read resolves success only
when the marker arrives; a stream that ends or errors before it exits
non-zero with "event stream interrupted before replay completed" — a
partial snapshot is never reported as success.

The retained `--events` alias test in `cli.test.ts` (server stopped ⇒
interruption report) moves to `-f --events` (follow mode), which is the
mode that follows.

## 5. Tests (failing-first, node:test next to the code)

1. **Config parse** (`cli/render.test.ts` or config dispatch tests):
   `parseConfigValue` on `["local/fake-runner"]` returns
   `['local/fake-runner']`; comma form unchanged; malformed JSON refused.
   Plus a CLI-level round-trip: `config set allowedRunners
   '["local/fake-runner"]'` then `doctor` shows no `unmatched` for it.
2. **Rebuild evidence merge** (`cli/candidates.test.ts`): with no stored
   snapshot/rows and a reviewed file entry + runner listing, the rebuilt
   candidate is eligible under free-only (zero cost, tool calls, context,
   access local, listed); without the file entry it stays ineligible with
   the four runbook reasons; a file entry without `cost` and `api-key`
   access stays `spend-unknown`; stored evidence wins over file values.
3. **End-to-end runbook** (new test in `cli/project-e2e.test.ts` beside the
   M8-04 one): scratch `DEVWEFT_HOME` + scratch git repo + fake `opencode`
   (answers `--version`, prints `local/fake-runner` for `models`, commits);
   `config set allowedRunners '["local/fake-runner"]'` via the real CLI;
   owner-only `reviewed-overlay.json`; `project add`; `task plan`; **no**
   snapshot file, **no** `catalogue refresh`; assert the worker commit
   lands on the task branch and `main` is unchanged. The existing M8-04
   E2E keeps passing unchanged.
4. **Event flood** (`controller/scheduler.test.ts`): many ticks with
   unchanged reasons ⇒ exactly one `no-eligible-candidate`; changed reasons
   (e.g. candidate list swapped via a fresh controller over the same store
   is *not* used — instead the harness candidate's reasons change by
   rebuilding the controller... see tasks: the test drives reasons change
   by ticking under one candidate set, then a second controller instance
   is avoided by using a candidate whose account sign-in flips through the
   store — account state is read from the candidate object, so the test
   mutates the injected candidate's `account.signedIn`) ⇒ a second event;
   lease succeeds (unblock) then blocks again ⇒ a third event.
5. **Logs exit** (`cli/cli.test.ts`): against a live serve, `logs --events`
   and `logs --events --task <id>` print existing output and exit 0 within
   a timeout; `logs --events -f` still follows (SIGINT exits 0); plain
   `logs` unchanged.

## Security notes

- The overlay file keeps its exact fail-closed loader (owner-only, schema,
  review fields, no gateway entries). The merge consumes only
  loader-validated entries; a refused file contributes nothing.
- No new network calls: the listing already runs `opencode models` at
  startup; `logs --events` one-shot reads the existing loopback SSE.
- `config set` JSON parsing is type-checked against the schema kind before
  the validated write; malformed input writes nothing.
- Tests: loopback only, no credentials read/stored, fake `opencode` on a
  scratch PATH, git-missing skip with reason (M8-04 E2E pattern).

## Platform differences

- None new: overlay owner-only checks already branch POSIX/Windows in the
  loader; the listing adapter already retries `opencode.cmd` on Windows;
  `logs` file/SSE paths are platform-neutral.

## Architect review (2026-12-10)

Reviewed the diff and re-ran the owner runbook literally against the branch (scratch DEVWEFT_HOME, scratch repo, fake `opencode` on PATH, no snapshot, no `catalogue refresh`). Reviewed overlay-file entries now fill only missing stored evidence (stored values win), and only via the existing owner-only loader. Blocked-state events are emitted once per change of reasons. One-shot `logs` reads until a server `replay-complete` marker (no id line) and fails on an interrupted replay instead of reporting a partial snapshot (corrected from a 250 ms idle heuristic). Review found a relaunch loop (a worker exiting without `task_complete` was relaunched under the same lease about once a second); corrected with a fenced `applyAttemptExit` giving exactly one transition per exit. Observed end to end: attempts 1–3 with tokens 1–3, `exited-without-report` → retryable each time, then `retries-exhausted` → failed with one escalation; 3 launches total; `main` unchanged. Reran: lint clean; `tsc` 0; `npm run check` (CI=true) 1573 pass / 0 fail / 16 skipped; release check ok; `openspec validate --strict` valid.
