# Proposal

## Why

On 2026-12-14 the owner rejected the Web UI for not matching `brand-guide.html` ("It has a lot of issues. This is not acceptable. Fix this properly."). The shell and Overview were rebuilt to the guide (R-H16, R-H17); Approvals, Tasks, Providers, Keys and Live logs still used free-flowing lists, provider cards, an inline form and a status-guide chip row. Live logs also looked empty because the virtual window was computed for a clamped scroll offset. Task R-H18.

## What Changes

- Approvals: two guide tables (Task | State | Updated | actions) with "ID · title", coloured state text, relative time and quiet Pass/Fail/Integrate buttons; the ADR-028 note becomes one muted line; "REVIEWED" mono label. Behaviour, confirmations and scope gate unchanged.
- Tasks: the "Status guide" legend is removed (the State column labels every row); filter chips use the guide's quiet `.status` style.
- Providers: a Provider | Kind | Endpoint | Status | Quota table with a quiet Test button and a "Manage keys →" link.
- Keys (was "Vault"): Backend / Lock state entries, a Provider | Label | Account | Last 4 | Expires table, an aligned add-key form (labels above 36 px inputs, max 420 px).
- Live logs: mono 12 px lines with a muted clock, a real empty state, and the follow-scroll re-applied after render so lines show.
- Tables keep table layout on phones and scroll inside their wrapper.

Traceability: DW-003, DW-021, DW-024, DW-006; ADR-019, ADR-028, ADR-041; brand guide §03; DESIGN.md §04/§06; GitHub issue: none filed (owner rejection relayed by the lead architect).

## Capabilities

### Modified Capabilities
- `web-ui`: removes "Tasks legend and review-versus-verified honesty" (replaced by "Tasks state column and review-versus-verified honesty"); modifies "Providers and Setup share the control-center components" (quota column); adds "Work, provider and activity pages use the guide's table language".

## Impact

`packages/web/src`: new `approvals-view.ts`; `providers-view.ts`, `vault-view.ts`, `tasks-view.ts`, the ApprovalsView/LogsView bodies in `main.tsx`, `styles.css` (R-H18 block, superseded rules deleted); tests. No endpoint, dependency or token change.
