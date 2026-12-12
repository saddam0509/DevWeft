# Proposal

## Why

`devweft status --project <id>` (text and `--json`) never exits against a
healthy live controller: the status handler awaits an unbounded event
follow (`followEvents`) to derive optional ambiguous-attempt annotations,
and the server holds the SSE stream open indefinitely. Proven by bounded
replay in task `d240be1c` (exit 124 at 20 s, no output; plain `status`
exits 0 instantly) — a documented one-shot, script-facing command hangs
forever. The living `cli` spec already requires one-shot status; this
change makes the `--project` case explicit and testable.

## What Changes

- `status --project <id>` remains one-shot (text and `--json`) even while
  the controller's SSE stream is live and idle: it prints the report and
  exits `0` without following live events.
- The optional ambiguous-attempt annotations are collected from a single
  bounded replay of stored events using the existing one-shot reader and
  the server's `replay-complete` marker (the #79 mechanism already used by
  `logs` without `-f`). No new API, auth, or alias behaviour.
- If the replay is interrupted, or a peer never sends the marker, status
  degrades to the task counts with no annotations — never fabricated
  annotations, never a hang.
- Existing JSON fields, exit codes, and the annotation reconciliation
  rules (latest `attempt-ambiguous` wins unless later
  `attempt-interrupted`/`attempt-exited` resolves it) are preserved.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `cli`: "CLI subcommands" requirement gains explicit `--project`
  one-shot scenarios (live-idle stream still exits; annotation collection
  is a bounded replay; interruption/no-marker degrades to counts without
  fabricated annotations). No other `cli` requirement changes; all prior
  scenarios are preserved.

## Impact

- Code (apply phase, not this proposal): `packages/devweft/src/cli/index.ts`
  status case only; reuse of `LoopbackClient.readEventsOnce`
  (`packages/devweft/src/cli/client.ts`). No change to streamed `logs -f`,
  TUI, the shared `/v1/events` API, admission/auth, or command aliases.
- Tests: normal-entry regression with the SSE stream held open, plus
  focused degradation coverage (interruption / no marker); no long sleeps.

## Traceability

- PRD: DW-003 (terminal-first CLI), DW-024 (resumable client streams),
  DW-022 (documented exit codes / machine output).
- ADR: ADR-018 (loopback HTTP/SSE contract, `Last-Event-ID` resume),
  ADR-020 (plain CLI subcommands; `logs -f` is the following view),
  ADR-036 (OpenSpec workflow).
- GitHub issue: release #29 workstream; related one-shot recovery #79
  (`replay-complete` marker). No separate issue opened by this proposal.
- EXECUTION.md: scenario 9 (streaming/resume boundary — one-shot reads
  end at `replay-complete`; only explicit follow modes stream live).
- Evidence: `/tmp/opencode/cli-verify-d240be1c/CLI-VERIFY-REPORT.md`
  (task `d240be1c`, base `57f1886`).

## Out of scope

- Streamed `logs -f` / `logs --task -f` and TUI follow behaviour.
- Shared `/v1/events` API, admission/auth, and command aliases.
- The packaged-SEA `serve` startup blocker (separate finding).
- Any new flag (e.g. `--follow` on `status`) — explicitly not proposed.

## Owner approval required

None. No new dependency, ADR change, spend, install, or GitHub setting;
lead-architect approval of this proposal suffices under ADR-036.
