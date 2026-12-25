# Proposal: web-premium-shell

## Why

The 2026-12-23 hostile UX review (`docs/research/evidence/critical-review-2026-12-23/WEB-UX-REVIEW.md`, 53 findings WUX-01…53) found the web UI is a well-tokenised prototype: dead controls (task search, Add account, row menus), a header that says "Connected" after the controller died, overview counts that contradict their pages, no routing or deep links, no "what did the agent change" view, an unbundled brand font, and a design system broken by 36 font sizes, 81 paddings and 13 radii. The owner asked for a premium, interactive product. (DW-003, DW-021; ADR-019, ADR-041.)

## What Changes

- **Design system** (`tokens.css`, `styles.css`, `ui.tsx`): the review's token proposal (4 px spacing scale, 7-step type scale, 5 radii, colour roles over the canonical brand hues, elevation e0–e3, glass only on the top bar and phone bar) and one set of components: Button (primary/secondary/ghost/danger × sm/md/lg, loading, real disabled look), Input/Select, Card, Table, Tabs, Sheet, Dialog, Toast, Tooltip, StatusBadge, EmptyState, Skeleton, SegmentedControl, Menu.
- **Fonts**: Geist, Geist Mono and Inter self-hosted from `@fontsource-variable/*` (OFL-1.1) through Vite (`font-src 'self'`; no CDN).
- **Shell**: 48 px sticky top bar (logo, project switcher, palette search field, live connection status), 232 px collapsible sidebar with the proposal's groups, icons and live counts, phone bottom bar, page header rule (breadcrumb → title + actions → tabs → content), right rail ≥1440 px on Overview.
- **Connection status from the event stream**: Connected / Reconnecting / Offline driven by `/v1/events` open/error state plus a `/v1/version` probe (WUX-05).
- **Hash router** (no library): the review's routes (`#/p/:project`, `/tasks?state=&q=`, `/tasks/:id/(overview|changes|activity|evidence)`, `/reviews`, `/chat/:session?`, `/agents[/roles|/sessions]`, `/connections/*`, `/knowledge/*`, `/learn`, `/activity`, `/settings/*`, `/setup`). Back, refresh and deep links work (WUX-09).
- **Task page**: a task opens as a page with Overview · Changes (file tree + per-file unified diff with line numbers and syntax colouring, from the existing diff route) · Activity (task events, conversation and an agent transcript when `GET /v1/tasks/:id/transcript` exists; a 404 shows an honest "not available yet") · Evidence (WUX-08).
- **Placeholders for ADR-044**: `#/agents/sessions` and `#/p/:project/chat/:session` mount a `SessionTerminal` component boundary that renders an explicit "not available yet" state until the sessions API and xterm.js land. No terminal is built here.
- **S1/S2 fixes**: WUX-01…07, 13–36 as listed in `tasks.md` (task search/filter reload, Add account, row menus never empty, overview scope labels, one status label map, opaque menus, one error per page, 40 px aligned tables, compact phone task rows, New task dialog, empty states, keys disabled while the vault is locked, activity filters, Setup as a full-screen route that opens on first run, Learn sections, Companions moved to Settings › Integrations).

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `web-ui`: adds requirements for hash routing, the task page with Changes/Activity, stream-driven connection status, the component system and self-hosted fonts, and the session placeholder boundary.

## Out of scope

- The sessions API, tmux host and the xterm.js terminal (ADR-044; separate change).
- The agent transcript route itself (backend team); the UI only consumes it when present.
- Controller API changes. WUX-12 (wrong CLI version string) is a controller detection defect; the UI shows the controller's string verbatim and is tracked separately if the probe is wrong.
- Changing `brand.tokens.json` hues. The web UI keeps the canonical brand colours; only roles, radii and scale change (see design.md, open question 1).
- A Tailwind migration or a router library.

## Owner approval

New runtime dependencies, pre-approved by the owner for this change (MIT/Apache UI libraries, OFL fonts): `@radix-ui/react-dropdown-menu`, `@radix-ui/react-tooltip` (MIT), `@fontsource-variable/geist`, `@fontsource-variable/geist-mono`, `@fontsource-variable/inter` (OFL-1.1). Recorded in `docs/technology-register/`. No spend, no protected settings.

## Traceability

- PRD: DW-003 (web control surface), DW-021 (premium UX), DW-024 (diff review), DW-026 (learning surface).
- ADRs: ADR-019 (React + Vite web UI), ADR-041 (brand design system), ADR-018 (loopback API, SSE), ADR-028 (dependency licence review), ADR-044 (live agent sessions — placeholder boundary only), ADR-036 (OpenSpec).
- Review findings: WUX-01 … WUX-36 (S1/S2), selected S3/S4 (WUX-38, 39, 40, 41, 42, 43, 49, 50, 51).
- GitHub issue: none yet.
- EXECUTION.md scenarios: web UI review and approval journey (task → changes → review), first-run setup journey.
