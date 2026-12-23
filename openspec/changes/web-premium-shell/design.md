# Design: web-premium-shell

## Context

`packages/web` (React 19 + Vite, ADR-019) is served same-origin behind admission with a strict CSP (`style-src 'self'`, `font-src 'self'`). Navigation was `useState(section)` in `main.tsx`; styling was 4,000 lines of accreted CSS. Views and their pure models are well tested (820 tests) and stay; this change replaces the shell, the routing, the design system and the specific defects in WEB-UX-REVIEW.md.

## Decisions

1. **Keep `SectionId` as the internal view key; add a hash router over it.** `router.ts` is pure: `parseRoute(hash) → Route` and `formatRoute(Route) → hash`, where a Route carries `section`, `projectId`, optional `taskId`/`taskTab`, and `query`. `useHashRoute()` subscribes to `hashchange`. Navigation is `location.hash = …`, so Back/refresh/deep links come from the browser. No router library (owner instruction). Two new sections: `integrations` (Design companions + architecture/recovery, moved out of Knowledge) and `sessions` (ADR-044 placeholder, the one deliberate non-live section).
2. **Areas become the proposal's sidebar groups.** Project: Overview, Tasks, Reviews, Chat & spec, Activity. Workspace: Agents, Connections, Knowledge, Learn. Bottom: Settings, Setup, collapse. Projects stays reachable via the switcher and palette.
3. **Task page instead of the drawer.** Row click navigates to `#/p/:project/tasks/:id/overview` (awaiting-review tasks open on `changes`). `TaskPage` reuses the existing sheet container's loaders. Diff parsing per file is a pure `diff-files.ts` (`parseDiffFiles`) plus a tiny token highlighter (`highlightLine`) that returns `{kind,text}` spans — React text nodes only, inert by construction.
4. **Connection state machine** (`connection.ts`, pure reducer): events `open`, `error`, `probe-ok`, `probe-fail`, `timeout` → `connected | reconnecting | offline | checking`. One app-level `EventSource('/v1/events')`; the timeout is 10 s.
5. **Design layer.** `tokens.css` keeps every canonical brand hue (brand-parity test) and adds the review's roles (`--bg-canvas/subtle/surface/elevated/hover/active`, `--border-subtle/default/strong`, `--text-tertiary`, `--accent*`, status `-subtle`), spacing 0–16, radii xs/sm/md/lg/full, 7 type steps + overline, e0–e3. `styles.css` is rewritten: legacy view rules kept only where still used, every value normalised onto the scale, and the new component layer (`ui.tsx` + CSS) last. `@layer legacy, system` makes the system layer win over any surviving legacy rule.
6. **Radix only where it removes real bugs.** (As built: only `react-tooltip`, whose tree is all MIT. `react-dropdown-menu` was not added; row menus use the in-house `RowMenu` with fixed positioning.) `@radix-ui/react-dropdown-menu` (row menus, project switcher; `modal={false}` so no scroll-lock `<style>` injection that the CSP would block) and `@radix-ui/react-tooltip`. Dialog stays the in-house `ModalDialog` (Radix Dialog's scroll lock injects a `<style>` element, blocked by `style-src 'self'`). Radix positions with React style props (CSSOM), which the CSP allows.
7. **Fonts.** `@fontsource-variable/{geist,geist-mono,inter}` imported in `main.tsx`; Vite emits woff2 under `/ui/assets`, served by the existing static route.
8. **Status map.** `status-meta.ts` exports `statusMeta(status) → {label, tone, icon}`; `tasks-model`, dashboard, approvals and the task page read it.

## Platform differences

The palette shortcut label is `⌘K` on macOS and `Ctrl K` elsewhere (`navigator.platform`/`userAgentData`). Fonts are bundled, so Linux no longer falls back to Noto Sans/DejaVu. No other OS-specific behaviour.

## Risks

- Source-pinning tests that assert old markup/CSS selectors need updating; each update keeps the behaviour the test protected.
- Hash navigation while the Roles draft is dirty: programmatic navigation goes through the existing guard; a browser Back while dirty reverts the hash and opens the guard.

## Open questions

1. The review's radii (8/12) and type scale differ from `brand.tokens.json` (panel 10, card 16). The web UI adopts the review's values; the brand owner should decide whether `brand.tokens.json` follows. Hues are unchanged.
2. WUX-12 (Cursor shows grok's version) originates in controller discovery, not the UI.
