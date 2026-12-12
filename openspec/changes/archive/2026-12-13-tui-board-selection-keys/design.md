# Design

## Context

See proposal.md for motivation. Current state:
`tuiActionForKey` (model.ts:371-372) maps `↑`/`k` and `↓`/`j` to
`{type:'scroll'}` unconditionally, before the `h`/`l` no-op and the
Enter-to-detail gate. The `select` action type exists but Enter is its only
producer (`delta: 0` → open detail in app.ts). The app-level fallback at
app.ts:652 (`action.type === 'none' && (j|k)`) is therefore dead: j/k never
yield `none` past the scroll branch. `moveTaskSelection` (model.ts:1320)
already clamps over `filteredTasks(state)` and is correct; only the key
mapping is wrong.

Focus model: `focusMcPane` maps every non-`tasks` mc pane to legacy
`events`, so legacy focus alone cannot distinguish `detail`/`log`/
`events`. The Enter gate already resolves this correctly via
`(mc?.mcFocus ?? mcFocusOf(focus)) === 'tasks'`; this design reuses that
exact predicate so the two gates can never disagree.

## Goals / Non-Goals

**Goals:**
- Board-focused ↓/j and ↑/k move the `▸` selection (`moveTaskSelection`).
- Scrollable-pane (log/events) keys keep scrolling by ±1.
- Preserve palette/filter/help/detail/confirming/Tab behaviour exactly.

**Non-Goals:**
- PageUp/PageDown on the board (keeps scrolling the event window).
- Agent-pane selection keys, mouse input, footer text changes.
- Any change to `moveTaskSelection` clamping or filtering semantics.

## Decisions

1. **Focus predicate in the model, single source of truth.** In
   `tuiActionForKey`, compute
   `const effectiveFocus = mc?.mcFocus ?? mcFocusOf(focus)` once (the same
   expression the Enter gate uses) and branch the arrow/vime keys on
   `effectiveFocus === 'tasks'` → `{type:'select-move', delta}`; otherwise
   keep `{type:'scroll', delta}`. Alternative considered: fixing only
   app.ts (branch before calling `tuiActionForKey`) — rejected because the
   footer contract and every other key rule live in the pure model, and a
   second mapping in the renderer would re-create the drift that caused
   this bug.
2. **New action type `select-move`, not a reused `select`.** The existing
   `select` action means "open detail for the selected task" (Enter,
   delta 0). Reusing it with delta ±1 would conflate two behaviours and
   force app.ts to guess intent from delta. A distinct `select-move`
   carries the movement intent; app.ts routes it to
   `moveTaskSelection(s, action.delta)`. Alternative: change `select`
   semantics to "move, then open on delta 0" — rejected as ambiguous.
3. **Legacy fallback: `focus === 'tasks'` boards, `focus === 'events'`
   scrolls.** With no mcFocus, `mcFocusOf` gives `tasks`→board,
   `events`→scrollable. This matches the pre-mission-control behaviour for
   existing tests/callers that pass only the legacy pane, and the model
   boots with both in agreement (`tasks`).
4. **Modal precedence unchanged.** The palette/filter/help/detail and
   confirming branches all return before the arrow branch in the current
   code path, except: palette-open returns `palette-query`/`none` early
   (line 348-351), confirming returns early (332-340), and filtering is
   handled in app.ts before `tuiActionForKey` is even called. Help/detail
   are passed via `mc` but currently do not gate j/k in the model —
   helpOpen/detailOpen only affect the Escape branch. To satisfy the
   "modals keep their keys" requirement without disturbing Enter/Esc,
   the arrow branch additionally yields `none` when
   `mc?.helpOpen || mc?.detailOpen`. In app.ts today, help-open `?`/Esc
   and detail Esc are handled in the `none` case, so returning `none`
   from the model preserves that path while guaranteeing no movement.
   Filtering/palette already return before this branch, so they are
   covered without new code.
5. **Remove the dead app.ts fallback.** Lines 650-655 (`action.type ===
   'none' && j/k`) become unreachable-by-construction once the model
   returns `select-move`; keeping it would be a second, divergent mapping.
   Delete it.

## Risks / Trade-offs

- [Existing tests assert j/k → scroll with legacy `events` focus] →
  Those assertions stay valid (events = scrollable); new tests pin the
  board branch with `tasks` focus / mcFocus `tasks`.
- [Detail pane focus (`mcFocus === 'detail'`) previously moved selection
  via the dead fallback's intent] → Per spec, detail is a scrollable/
  overlay context: keys scroll as they did before this change (the
  fallback never actually ran). No behaviour regression vs. shipped code.
- [Callers omitting mcFocus with legacy `tasks` focus now get select-move
  instead of scroll] → Intended fix; the footer always advertised move.
  PageUp/PageDown remain the board's scroll escape hatch.

## Migration Plan

No migration: pure key-mapping change in the model plus one new action
type consumed by the existing Ink app. Rollback = revert the two files;
no persisted state is affected.

## Open Questions

None. Platform note (ADR rule): Ink key events (`upArrow`/`downArrow`/
`pageUp`/`pageDown`, printable `j`/`k`) are identical on Linux, macOS and
Windows; no platform difference applies.
