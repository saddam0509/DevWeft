# Design

## Context

`packages/website` is a private Vite+React 19 hash SPA on pine/ochre (`DESIGN.md`). M14/M15 shipped eight explainer routes, TerminalStage progressive CSS, interactive provider/platform lanes, and two product PNGs. Owner quality bar (developer/AI vibe, real UI/TUI, interactive explainers) still exceeds that inventory. Evidence packs already hold verified dark 1440 PNGs (`ui-m9-01/`, `first-10-minutes-2026-12-11/`) — reuse those; do not invent screenshots. ADR-035 bans Google Fonts/telemetry; ADR-029 keeps marketing out of SEA.

## Goals / Non-Goals

**Goals:**

- Gallery of ≥6 verified product PNGs wired through `assets.ts`.
- ≥1 live HTML `data-ui-fragment` inside `app-frame` (task board or dashboard strip).
- TUI mission-control CSS/HTML stage with progressive local motion.
- One `data-moment` per explainer page; reduced-motion static.
- Stronger architecture hub / provider lane craft without new deps.
- Tests that fail closed on missing assets or missing markers.

**Non-Goals:**

- Public publish; new router/deps; third-party GIF/CDN; colour redesign; taste-skill Stop hooks; product `packages/web` feature changes.

## Decisions

1. **Screenshot source:** copy only dark 1440 frames from `docs/research/evidence/ui-m9-01/` and `first-10-minutes-2026-12-11/` into `packages/website/public/product/`. Prefer: `tasks`, `providers`, `settings`, `command-palette`, `setup-detect` (already present), `dashboard` (already present). Light/390 variants stay in evidence packs.

2. **Live fragments vs PNGs:** taste bar for software = live HTML UI in `app-frame`. Implement pure React/CSS mocks labelled as illustrative local UI (no fake metrics). Keep real PNGs for honesty on adjacent sections.

3. **TUI stage:** CSS/HTML board (columns / selected row / status strip) — parallel to TerminalStage. Motion = CSS stagger + cursor pulse only. No canvas, no remote media. Owner asked for “gifs”; DESIGN forbids third-party GIF hosts — local CSS progressive motion is the approved substitute.

4. **Moments:** encode taste “one dealt moment” as `data-moment="<id>"` without enabling taste Stop hooks. IDs: `pinned-chapters` (How), `audience-rail` (Audiences), `hub-pulse` (Architecture), `lane-focus` (Providers), `os-matrix` (Platforms), `licence-reveal` (OpenSource), `cta-enter` (GetStarted). Home uses `data-enter` hero only.

5. **Skills for workers (mandatory):** `frontend-ui-engineering` (compatible); OpenSpec apply skill when ticking tasks; `graphify` before exploring `packages/devweft`/`packages/web` for copy accuracy. Do **not** enable taste-skill hooks; DESIGN.md is the deal. Ponytail optional for overbuild cuts.

6. **Branching:** implement on `website/premium-redesign` worktrees (`worktree:false` when AM would base on `origin/main`); architect merges to `docs/foundation` after review.

## Risks / Trade-offs

| Risk | Mitigation |
|---|---|
| Screenshots look dated vs current UI | Prefer latest `ui-m9-01` + first-10 packs; caption as product UI without version claims |
| Live fragments invent metrics | Spec forbids; tests grep for %/stars/uptime patterns |
| Motion feels AI-slop | Sharp 4–6px radius, pine/ochre only, no glow/violet; reduced-motion kill switch |
| Scope creep into product packages | Files-allowed limited to `packages/website/**` |

## Platform notes

Marketing site is static and OS-agnostic. Platforms page continues to disclose Windows L0 / reduced isolation (ADR-023). Screenshots may be Linux-captured; captions must not claim exclusive OS.

## Open questions

None blocking. Optional later (not this change): self-host IBM Plex woff2 under Apache-2.0.
