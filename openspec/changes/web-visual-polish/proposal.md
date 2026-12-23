# Web visual polish

## Why
Owner review on 2026-12-23: the task Overview and Activity tabs, every Settings tab and Setup look flat (one-colour text, raw event lines), code and long values widen the page, and Setup renders without the sidebar while its step tabs ahead of the current step do nothing. The web app must be usable on its own (PRD DW-003, DW-024; ADR-019, ADR-041).

## What Changes
- Setup renders inside the normal shell (sidebar, top bar); every step in the step navigation opens (later steps jump ahead, the steps passed over count as skipped).
- Task Overview: status-aware banner, contract sections with coloured headings and icons, acceptance checklist with a met / not-yet-met state, a titled details card.
- Task Activity: event timeline with a family per kind (lifecycle, agent, review, integration, spec, problems), icons and colours, actor chips, relative + absolute time, family filters, a sticky header, its own scroll, and collapsible payload details as key/value rows or code blocks.
- Shared `CodeBlock` (language label, copy, own horizontal scroll); mono chips for paths and ids; status pills.
- One tab style: icon, label, accent underline, count badge; arrow/Home/End keys on the task tabs.
- Settings area: card sections, coloured headings, pills, key/value rows, table scroll.
- Thin themed scrollbars; tables scroll in their own wrapper; no page-wide horizontal scroll.

## Impact
- web-ui spec (ADDED). Code: packages/web/src/{activity-timeline.ts, primitives-view.ts, task-page.tsx, task-page-model.ts, tasks-view.ts, settings-view.tsx, setup-view.ts, setup-wizard.tsx, nav.ts, section-icons.ts, main.tsx, styles.css}; tests in packages/web/test.
