# Proposal

## Why

ADR-041 and the `web-ui` accessibility baseline already require WCAG 2.2 AA (landmarks, labels, focus, keyboard, contrast, reduced-motion), but Wave 9/10 shipped many premium surfaces without a consolidated audit and gap-fix pass. M11-02 closes that delivery gap with evidence and targeted fixes (#99).

## What Changes

- Produce an accessibility audit checklist with pass/fail evidence for the premium shell (dashboard, tasks, setup wizard, providers, vault, roles, recipes, command palette, live regions).
- Fix material AA gaps found by the audit (markup, focus order, labels, contrast tokens, reduced-motion) with deterministic tests or axe-style checks already used in-repo.
- Delta the `web-ui` spec only where audit findings prove a missing or weak requirement; do not invent new product surfaces.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `web-ui`: tighten or add scenarios for audit coverage of Wave 9/10 views if gaps are material; otherwise record “requirements already stated; implementation gap fixed” in design/tasks without new requirements.

## Impact

- Code: `packages/web` (shell, views, tokens, tests). Possibly shared fixtures.
- APIs/deps: none; no new paid a11y SaaS; no new npm dependency without OWNER-ACTIONS.
- Owner approval: none unless a new dependency is required (escalate then).

## Out of scope

- Learning-panel a11y that lands in M11-01 (re-audit those panels after M11-01 merge if needed).
- Native TUI Ink accessibility (separate from web WCAG).
- Full third-party axe CI product subscription.

## Traceability

- PRD: DW-003, DW-021
- ADRs: ADR-041, ADR-019, ADR-036
- GitHub: #99
- EXECUTION.md: premium UX / student accessibility adjacency
