# Proposal: M9-01 Premium web foundation (#83)

## Why

The web UI from M5-01/M8-03 is functional but plain: a single-column `styles.css` with no design tokens, no app shell, no theme, and no motion. ADR-041 decision 1 (owner, 2026-12-11) approves a premium web foundation: its own design-token system (CSS custom properties, no CSS framework), motion for animation, Radix UI primitives for accessible components, and lucide-react icons — subject to the licence gate and SBOM. The wave-9 contracts in `docs/architecture/UX-API-CONTRACTS.md` define the dashboard shape and the sections wave 9 will fill (Dashboard, Providers, Roles, Vault, Recipes, Settings). This change lands the foundation and a dashboard view so later waves build on it instead of restyling ad hoc.

## What Changes

- **Design system ("Weft")**: semantic CSS custom-property tokens in `src/tokens.css` (deep indigo-night dark base `#0B0D1A` range, light theme, aurora accents violet → cyan → teal, glass surfaces, hairline borders, 8 px grid, Inter-style system stack with tabular numerals). State colours are semantic tokens (running, review, failed, done) and never colour-only — every state pairs an icon/font glyph with a label. Light/dark themes are selected by a toggle and `prefers-color-scheme`; a `data-theme` attribute carries the choice. A node:test contrast checker parses the tokens and asserts WCAG 2.2 AA ratios for the text/background pairs used by the views.
- **App shell**: collapsible sidebar with the twelve sections (Dashboard, Tasks, Providers, Roles, Vault, Recipes, Logs, Approvals, Skills, Plugins, Settings, About); top bar with project switcher, connection status pill, and theme toggle; Ctrl/Cmd-K command palette (navigate, search tasks, run actions) built on a radix dialog; toasts; skeleton loaders. Below ~720 px the sidebar becomes a bottom bar. Sections without a backend yet (Providers, Roles, Vault, Recipes, Settings) show a "coming next" placeholder bound to the contract fixtures.
- **Dashboard view**: built against fixtures of `GET /v1/dashboard` (UX-API-CONTRACTS.md) until the live route lands — live agent cards joined by an SVG "thread" that flows while the agent runs and settles when it stops, task board by state with animated card moves, provider health, free vs paid runs, and recent escalations. The view feature-detects the live route: a 404 falls back to fixtures with a visible "fixture data" banner; a live 200 renders the real data with no banner.
- **Motion**: the `motion` package drives layout/shared-element transitions, spring physics, staggered list entry, and number tweening; nothing animates longer than 400 ms on navigation. All motion is disabled or reduced under `prefers-reduced-motion` (CSS media query plus a JS matchMedia guard in the motion helpers).
- **Six views rebuilt on the shell** (tasks, logs, approvals, skills, plugins, about) with their existing behaviour intact: scope gates (`canApprove`, `canDecidePlugins`), full-network acknowledgement, exactly-one-POST guards, virtualised logs, inert rendering, and explicit failure/empty states all survive. Tables become cards on narrow screens.
- **Dependencies** (ADR-041, exact-pinned, licence-gate clean): `motion`, `@radix-ui/react-dialog`, `@radix-ui/react-switch` (and any further radix primitive the shell needs), `lucide-react`. Recorded in `THIRD-PARTY-NOTICES.md`, the CycloneDX SBOM, and the licence gate so `node scripts/release.ts check` stays green. No CSS framework.
- **Playback of existing guarantees**: strict CSP unchanged (no inline scripts or styles that break it), cookie bootstrap unchanged, SSE live updates retained. Evidence screenshots at 390 px and 1440 px, dark and light, land in `docs/research/evidence/ui-m9-01/` when Chromium from `~/.cache/ms-playwright` is present; otherwise recorded as skipped with a reason.

## Out of Scope

- Implementing the backend routes (`GET /v1/dashboard`, vault, roles, recipes, discovery): the UI feature-detects and uses fixtures. No `packages/devweft` change except a CSP hash if a new asset deterministically requires one.
- The TUI mission control (ADR-041 decision 7) and guided setup wizard: separate wave-9 tasks.
- Any new dependency beyond the ADR-041-approved three families; any ADR, `AGENTS.md`, status, or handover edit by the worker.

## Traceability

- PRD: DW-003 (web UI control surface), DW-021 (accessibility/learnability), DW-024 (review flow visibility), DW-001 (licence transparency).
- ADRs: ADR-041 decision 1 (stack and tokens), ADR-019 (web UI framework), ADR-018 (same-origin admission), ADR-028 (licence gate), ADR-036 (OpenSpec).
- GitHub: #83 (M9-01).
- EXECUTION.md: scenario 8 (scoped approval through the UI) — approvals view behaviour preserved; scenario 3 (live progress visibility) — dashboard and live logs preserved.
