# Tasks: task-lifecycle-controls (IMPL f7d3b67e)

Test-first per design.md §7. No commit; worker leaves tree for architect REVIEW a1570e64.

## 1. Store
- [x] 1.1 `store/lifecycle.test.ts` (failing): migration 16, retryOf round-trip, updateTaskFields partial, replaceTaskDeps sync, deleteTask + events survive, taskAttempts.
- [x] 1.2 Migration 16 `retry_of`; thread through insertTask/toTask/TaskRow; port methods updateTaskFields/replaceTaskDeps/deleteTask/taskAttempts.

## 2. Controller
- [x] 2.1 `controller/lifecycle-commands.test.ts` (failing): all allowed/refused transitions, cancel cascade, hold/release-hold, pause exit mapping, retry/request-changes, edit incl 3-node cycle, delete rules.
- [x] 2.2 TaskStatus cancelled; ALLOWED edges; classify TERMINAL; TaskExit stopReason owner-pause; applyAttemptExit killed+owner-pause -> checkpointed.
- [x] 2.3 Eight port commands with exactly-one task-command event / transition-refused on refusal.

## 3. Serve/API/execution
- [x] 3.1 `cli/serve-lifecycle.test.ts` (failing): 200/409/403, envelopes, stop seam + exit race exactly one transition, prompt note after pause.
- [x] 3.2 StopReason 'owner-pause'; ServeDispatcher.stopAttempt; LiveAttempt.ownerStopped + exit-handler skip; ServeHandler.attachStopAttempt + runServe wiring; handleCommand 8 cases; serializeTask + api serializers (retryOf/dependencies/blockedReason/attempt); TERMINAL_TASK_STATUSES.

## 4. Web
- [x] 4.1 `packages/web/test/lifecycle-actions.test.ts` (failing): taskActions matrix/scopes/attempt gate, blockedLabel, cancelled chip, command bodies, note-required, cycle error surface, rendered menu/sheet markup.
- [x] 4.2 tasks-model taskActions; dashboard STATE_LABELS/stateTone/stateMeta + blockedLabel; state-chip X icon; api.ts TaskSummary/TaskCommandBody/post results.
- [x] 4.3 tasks-view row ⋯ menu + sheet actions slot; main.tsx TaskSheetActions bar/confirm/edit forms, TasksView menu/confirm/toast state, ApprovalsView request-changes kind; approvals-view pending action + confirm note field.
- [x] 4.4 styles.css appended `.lc-` block only.

## 4b. Architect review round (2026-12-14)
- [x] 4b.1 Merge conflicts resolved onto R-H20: `cancelled` in status-tone.ts (symbol `-`, tone idle, label Cancelled) was already present landed-side; dropped parallel failed-tone/X-icon mappings (dashboard stateTone/stateMeta/STATE_LABELS now delegate; state-chip renders symbol + optional blockedLabel); CSS blocks kept (.br- in place, .lc- appended last, braces balanced).
- [x] 4b.2 Delete safety: refused (409) while any non-terminal task depends on the target — `delete refused: tasks X, Y depend on <id>; edit or cancel them first`; controller + serve tests added; target's own outgoing edges still removed with it.
- [x] 4b.3 Approvals actions fit at 1440 and 390: `.gp-actions` wraps (flex) and ≤720px the approvals table drops the 720px floor (own `gp-approvals` class) so Pass/Fail/Request changes stay on-screen.
- [x] 4b.4 Gates: typecheck clean; `npm run check` 2204 pass/0 fail/29 skipped; `node --test packages/web/test/*.test.ts` 463/463, 0 skipped; openspec validate --strict valid. SEA rebuilt; re-shots r2-*: tasks dark/light 1440 + menu, approvals 1440 + 390, `- Cancelled` chip, delete-refused banner.

## 5. Verify
- [x] 5.1 Targeted tests green; `npm run check` (2203 pass / 0 fail / 29 skipped — skipped are the Node-26 SEA smokes; typecheck clean); `openspec validate task-lifecycle-controls --strict` valid; `graphify update .` local only (rebuilt 19207 nodes). `npm run lint` still fails only on 6 pre-existing baseline errors in untouched files (tasks-sheet.tsx, roles-view.ts, task-notes.test.ts — verified on base 062b3eb).
- [x] 5.2 Live SEA run on copied test home (`/tmp/claude-1000/s/420666277159/scratchpad/f7d3b67e/home`); screenshots 1440 dark / 1440 light / 390 in `shots/`; flows: cancel draft (× Cancelled chip + toast), hold+release ready (! On hold → Ready + menu), retry failed (→ lc-failed-r1 + toast), request-changes (s1 → rejected, follow-up s1-r1), edit deps incl refused cycle (transition-refused in sheet evidence), delete draft (row gone + toast).
- [x] 5.3 Removed node_modules symlink and dist/ build output; ticks done; `agent-manager task finish f7d3b67e`; report to architect 92f67aac incl Skills applied:. Remaining guide differences: none observed — actions/menu/toasts follow the guide language; `.lc-` block uses tokens only (box-shadow removed to satisfy brand-parity/guide-shell CSS bans).
