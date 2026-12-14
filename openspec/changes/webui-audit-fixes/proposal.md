# Web UI functional-audit fixes (R-N07)

## Why

The owner reported padding problems and buttons that do not work properly.
The R-N06 functional audit
(`docs/research/evidence/webui-functional-audit-2026-12-14/defects.md`)
verified 19 defects (WD-01…WD-19, WD-20 suspect-FP): a clipped state-history
timeline at 390 px, area tabs without tab semantics, undersized interactive
targets (22–38 px tall across the app), tight phone bottom-bar padding,
focus lost to `<body>` after dialogs and view switches, and one
unreproduced HTTP 400 on `GET /v1/projects` during fast tab switching.
Seven further audit claims were disproven (FP-1…FP-7) and must not be
"fixed".

## What changes

- WD-01: the Workers state-history timeline scrolls inside its container at
  390 px (or reflows labels) so segment labels and the time axis are fully
  visible; no page-level horizontal overflow.
- WD-02: area tabs become a real `tablist`/`tab` pattern with arrow-key
  navigation (Left/Right/Home/End), roving tabindex, keeping URL/history
  and `aria-current` routing behaviour.
- WD-03…WD-14, WD-16: every interactive target is at least 40×40 px on
  desktop and 44×44 px at 390 px, fixed at the shared button/chip/row/input
  classes (area tabs, header More, open-task rows clickable across the
  whole row, history chips, "Show data table", filter chips, provider Test
  buttons, text buttons, header controls, search input, New task, Integrate
  locally, dialog and wizard actions) rather than per-control patches.
- WD-15: phone bottom bar items carry at least 8 px padding to the bar
  edge, safe-area inset kept, content clearance unchanged.
- WD-17/WD-18: focus returns to the invoking control after a dialog or
  confirm is cancelled/closed, and moves to the new view's heading after
  view switches at 390 px (WCAG 2.4.3).
- WD-19: stale GETs are aborted and identical in-flight GETs de-duplicated
  in the api client, so rapid tab switching never sends malformed queries
  and stale responses never render.

Out of scope: the disproven FP-1…FP-7 rows; any new screen, route or
dependency; WD-20 unless the rerun shows a real defect (then record it).

## Traceability

- PRD: DW-022 (responsive, accessible Web UI), DW-024 (Tasks & reviews
  reachability from Overview); DESIGN §04 (56 px top bar, 24 px workspace),
  §10 (640 breakpoint rows-to-cards).
- ADRs: ADR-041 (Web UI surface), ADR-019 (React web UI), ADR-028 (no new
  dependency), ADR-036 (this OpenSpec change).
- WCAG 2.2 AA: 2.5.8 target size (minimum 24 px; this change enforces the
  audit's 40/44 px bar), 2.4.3 focus order.
- GitHub issue: none yet (audit evidence packet is the record).
- EXECUTION.md scenarios: none (no execution-model change).

## Owner approval

None required: no new dependency, spend, install, ADR change or protected
setting. Routine proposal under the continuous-development mandate.
