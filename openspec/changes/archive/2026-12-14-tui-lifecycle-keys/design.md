# Design: TUI task lifecycle keys (R-N08)

## Context

The Web UI implements the R-N01 lifecycle matrix as the pure
`taskActions(status, scopes, { attempt })` function
(`packages/web/src/tasks-model.ts:264`) and posts
`{ command: 'cancel' | 'hold' | 'release-hold' | 'pause' | 'resume' |
'retry' | 'request-changes', note }` to
`POST /v1/tasks/:id/commands` (local scope). The TUI model
(`packages/devweft/src/tui/model.ts`) currently binds `r` to review
(DESIGN §08), `R` to retry, `p` to pause, `h`/`l` to tree-group
collapse/expand, and `n` to the steer note; lifecycle commands for
cancel/hold/request-changes do not exist, and retry/pause send
immediately with no status gate or confirmation.

## Goals / Non-goals

Goal: expose cancel, hold/release-hold, pause/resume, retry and
request-changes on the selected task, gated by the same status/scope
matrix as the Web UI, confirmed y/N, with request-changes prompting
for a required note. Non-goals: `edit`/`delete` keys, palette entries
for lifecycle actions, controller/API changes, rebinding existing keys.

## Decisions

1. **Shared matrix, duplicated pure table.** `taskActions` lives in the
   web package; `packages/devweft` must not import `packages/web`
   (boundary check: cross-package relative imports are refused, and the
   SEA bundle ships only `devweft`). The TUI therefore mirrors the
   matrix as a small pure table `lifecycleActionsFor(status, scopes,
   attempt)` in `tui/model.ts`, kept in lockstep by a test that asserts
   the status→action mapping for every status. The state machine is
   not duplicated: commands still go through the controller route,
   which remains authoritative on every edge.
2. **Key conflicts resolved status-contextually, no rebind.** The task
   brief names `r` for retry, but `r` is the DESIGN §08/CORRECTION-1
   review binding (living spec: "Existing bindings SHALL NOT be
   removed or rebound"). Resolution (review correction, 2026-12-14):
   one key, one meaning — `r` stays review everywhere, and retry is `R`
   only (its existing binding) on retryable tasks. `p` pauses
   `leased`/`running` and resumes `checkpointed` (the brief's "pause"
   on `p` covers the pause/resume pair).
   `h` keeps its collapse meaning except on a task board where the
   selected task offers hold/release-hold: there `h` arms hold/release
   and `l` still expands; collapse remains on `h` in agents/tree
   contexts and via the tree overlay. `c` and `x` are new bindings
   (no collision: neither is currently acted on).
3. **Confirmation state.** Extend the existing two-step confirmation:
   lifecycle actions arm `state.lifecycleConfirm` (taskId, action,
   label, confirm text from the matrix) and require `y`/Enter; `Esc`
   cancels out. `x` first opens a footer note prompt modelled on the
   steer prompt (bounded text, `setNoteText`, empty submit refuses
   locally with a message, `Esc` cancels), then arms the same
   confirmation. Retry/hold/pause/resume also confirm (brief: "Every
   destructive action asks y/N first" — extending the gate to all five
   keeps one uniform, safer interaction and matches the Web UI, which
   confirms destructive and note actions at minimum).
4. **Strip and help.** `footerRows` shows the selected task's valid
   lifecycle hints (fixed order, each key once, disabled ones omitted)
   plus the global keys; the global `R`/`p` hints appear only when the
   selected task offers no lifecycle action. `helpText` and
   `TUI_HELP_LINE` gain the `c`/`h`/`x` lifecycle entries (`r` stays
   review, retry is `R`); `TUI_KEYS` gains cancel/hold/requestChanges.
5. **Seam.** `TuiTaskCommands` gains `cancel`, `hold`, `releaseHold`,
   `resume` and `requestChanges(taskId, note)`; `cli/tui.ts` wires each
   to `POST /v1/tasks/:id/commands` with the matching body. Results
   render through the existing `approvalMessage` overlay (refusals
   verbatim via `message`), and a successful command triggers no local
   state fabrication — the SSE refresh updates the row.

## Risks / trade-offs

- Matrix drift between web and TUI tables → mitigated by the parity
  test over all statuses.
- `h` dual meaning (hold vs collapse) → disambiguated by view/focus:
  hold arms only when the tasks pane is focused and the selected task
  offers hold/release-hold; the help text documents both.
- Confirming retry/pause changes existing one-key behaviour → accepted
  per the brief's confirm-first rule for destructive-class actions;
  recorded as a behaviour change in the proposal.

## Migration plan

None (additive bindings; no stored state or wire change).

## Open questions

None.
