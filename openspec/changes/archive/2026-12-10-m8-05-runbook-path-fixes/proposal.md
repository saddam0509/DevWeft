# Proposal: M8-05 runbook path fixes (owner-path eligibility, event flood, logs exit)

## Why

Following `docs/operations/RELEASE-0.1-RUNBOOK.md` literally against the real
product (scratch `DEVWEFT_HOME`, scratch git repo, fake `opencode` on PATH)
found three defects (GitHub #79):

1. **The documented owner path never makes a runner eligible (critical).**
   `config set allowedRunners '["local/fake-runner"]'` stores the JSON text as
   one array element (the value is comma-split, never JSON-parsed), so the
   runner key never matches anything — doctor reports `unmatched:
   local/fake-runner` and serve cannot parse the key. Even with a correctly
   written `config.json`, serve's evidence rebuild (`rebuildServeCandidates`)
   always yields candidates built only from stored snapshot/overlay rows, so
   the M1-14 reviewed-overlay-file merge never applies when `allowedRunners`
   is set: the owner's reviewed entry (zero cost, limit, toolCall, access
   `local`) is dropped and the task stays `ready` forever with
   access-unverified / not-listed / spend-unknown / no-tool-calls. The M8-04
   E2E passed only because it also wrote `catalogue-snapshot.json` and ran
   `devweft catalogue refresh`, which the owner runbook never says.
2. **Event flood.** While a task cannot be scheduled, the controller appends
   a `no-eligible-candidate` event every scheduler tick (~1/s; 104 identical
   events in under two minutes), bloating the store, logs and SSE.
3. **`devweft logs --events` without `-f` never exits.** It keeps streaming
   (timed out after 20 s holding 170 lines) instead of printing what exists
   and exiting 0.

## What Changes

- **`config set` parses JSON for array keys (item 1a):** `parseConfigValue`
  accepts a JSON-array spelling for `string-array` keys (`["a/b"]` → the
  array), keeping the existing comma form for hand-typed values. The
  runbook's documented `config set allowedRunners '["local/fake-runner"]'`
  then stores the array it appears to store, and `config get` shows the same.
- **Reviewed-overlay-file evidence in the rebuild (item 1b):** serve loads
  the owner-only reviewed overlay file once at startup and hands its entries
  to the candidate rebuild as owner-reviewed evidence. For an
  `allowedRunners` entry whose stored evidence is missing a field, the
  reviewed entry supplies that field: cost, `limit.context`, `tool_call`,
  overlay access/trainsOnPrompts, and listing (source `overlay`, per the
  living provider-eligibility spec). Stored catalogue/overlay evidence wins
  where present; the file fills gaps only. Listing still comes first from
  the live `opencode models` listing at startup (source `runner`).
  Every fail-closed rule is kept: unknown price still refuses in free-only
  mode; a non-owner-only, malformed or unreviewed file is still refused
  wholesale (no evidence at all); nothing becomes eligible without the
  owner's file. The M1-14 `mergeOverlayCandidates` fallback and the
  `catalogue refresh` reload keep working unchanged.
- **Doctor `unmatched` (item 1c):** doctor compares overlay entries against
  the resolved `allowedRunners`; once `config set` stores what it shows,
  `local/fake-runner` is matched and no longer reported unmatched. No doctor
  change is needed beyond that — verified by test.
- **Scheduler event de-duplication (item 2):** `no-eligible-candidate` is
  emitted when a task's blocked state starts or its reasons change, never
  once per tick with an identical payload. Unblocking (a lease, or leaving
  the tick's leasing phase) then blocking again emits a fresh event.
- **`logs` one-shot exit (item 3):** without `-f`/`--follow`, `logs`,
  `logs --events` and `logs --task <id> [--events]` print what exists and
  exit 0; only `-f`/`--follow` follows (events via SSE, task logs via the
  local files). `--events` remains the retained alias for the SSE path.

## Out of Scope

- `packages/devweft/src/sandbox/**` (M8-01 is open there) and
  `packages/web/**` (untouched).
- Changing the reviewed-overlay file format, the catalogue snapshot format,
  or the stored-overlay-row schema (cost/limit/toolCall stay in the file;
  rows keep access/training metadata only).
- Wiring the running controller to re-read the overlay file on change
  (restart semantics stay as documented; `catalogue refresh` already
  reloads it into rows).
- Any change to `eligible()`, the Reason set, or spend policy.

## Capabilities

### Modified Capabilities

- `provider-eligibility`: controller candidates are built from stored
  evidence **and** the startup-reviewed overlay file (gaps only); a reviewed
  overlay-file entry counts as owner-reviewed evidence (access, price,
  limit, tool calls, listing) in the rebuilt candidates when stored
  evidence is missing.
- `cli`: `config set` accepts a JSON-array spelling for array keys; `logs`
  without `-f` is one-shot and exits 0 (only `-f`/`--follow` follows).
- `controller`: `no-eligible-candidate` is emitted on blocked-state start
  or reason change only, not per tick.
- `client-api` (correction): the SSE handler sends one id-less named
  `replay-complete` marker after the replay, so the one-shot `logs
  --events` read ends deterministically (no idle-window heuristic) and a
  stream that drops before the marker exits non-zero instead of reporting
  a partial snapshot.
- `worker-execution` + `task-lifecycle` (correction 2): every worker exit
  applies exactly one fenced lifecycle transition; a clean exit without
  an MCP completion report is worker loss (`running→retryable`, lease
  released, retry budget consumed) — ending the same-token relaunch loop.

## Impact

- Affected code: `cli/render.ts` (value parsing), `cli/serve.ts` (overlay
  evidence wiring), `cli/candidates.ts` (rebuild merge), `cli/logs.ts`
  (one-shot events), `cli/client.ts` (marker-aware one-shot read),
  `api/api.ts` (replay-complete marker; added to allowed files for the
  correction only), `controller/controller.ts` (event de-duplication);
  correction 2: `controller/types.ts`/`index.ts` (fenced `applyAttemptExit`
  port), `cli/serve.ts` (exit handler + dead-attempt dispatch guard), plus
  tests. `docs/operations/RELEASE-0.1-RUNBOOK.md` needs no step change
  — the product now does what the runbook already says.
- Traceability: PRD DW-003, DW-005, DW-006, DW-009, DW-023, DW-024; ADR-014,
  ADR-017, ADR-018, ADR-020, ADR-021, ADR-031, ADR-036, ADR-038. GitHub #79.
  EXECUTION.md scenarios 8 and 9 (runbook owner path; `logs -f` resume).
- Owner approval required: none (no new dependency, ADR change, spend,
  install or GitHub setting). No `main` change.
