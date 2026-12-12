# Design

## Context

See `proposal.md` — Why. Current `@devweft/website` is a one-file React landing (`App.tsx` + `styles.css`) with pine/ochre paper tokens and a static SVG weave. Product truth lives in `docs/product/VISION.md`, `README.md`, and verified screenshots under `docs/research/evidence/first-10-minutes-2026-12-11/`. Constraints: ADR-019 (React/Vite), ADR-029 (private package, not SEA), ADR-035 (no telemetry), ADR-028 (no new dep without licence review), ADR-023 (Linux/macOS/Windows named honestly).

## Goals / Non-Goals

**Goals:**

- One locked design system (`packages/website/docs/DESIGN.md`) that every page worker must follow.
- Multi-route explainer teaching what / whom / how / why / providers / platforms / OSS / get-started.
- Developer-tool vibe: dark pine ground, ochre accent, mono CTAs, real UI + terminal-in-progress visuals.
- Parallel OpenCode implementation with hallucination-proof task briefs and no new npm dependencies.

**Non-Goals:**

- Publishing the site; changing `packages/web` product behaviour; adding react-router / Framer / analytics; Google Fonts CDN; inventing metrics or testimonials.

## Decisions

### D1 — Routing without new dependencies

**Choice:** Hand-rolled hash router (`#/`, `#/how-it-works`, …) inside the existing React 19 SPA.
**Why:** Avoids `react-router` (owner-gated new dependency). Works from static hosts that only serve `index.html`.
**Alternatives:** Vite MPA multi-HTML (more build config, harder shared chrome); path router needing host rewrite rules.

### D2 — Design deal (taste software / developer-tool)

Locked for workers (also written into `DESIGN.md`):

| Token | Value | Notes |
|---|---|---|
| `--p-bg` | `#0c1210` | near-black pine |
| `--p-surface` | `#151c18` | elevated panels |
| `--p-ink` | `#e8f0e9` | primary text |
| `--p-muted` | `#8a9a8e` | secondary text |
| `--p-accent` | `#d9a441` | existing brand ochre |
| Radius | `sharp` (2–4px controls, 6px frames) | developer-tool |
| Type | IBM Plex Sans + IBM Plex Mono via **system stack only** (or self-hosted woff2 under `public/fonts/` with Apache licence notice) | **no** `fonts.googleapis.com` |
| Hero | split: copy left, product UI right | real screenshot in app-frame |
| Nav | `nav-cards` style: labelled destinations, not hamburger-only on desktop | |
| Footer | `footer-columns` | GitHub, licence, no-tracking |
| Moments | `counter-rolls` (proof figures from README facts only) + `pinned-chapters` for how-it-works steps | under reduced-motion: static |
| Ground | subtle paper/noise CSS only; optional one shader later — prefer CSS gridpulse/scanlines that degrade | |
| Anti-slop | no violet; no cream/terracotta editorial; no glow stacks; no pill clusters; no generic dashboard mock without DevWeft chrome; one section ≈ one screen at 1440×900 | |

**Why not lunar-grey-bronze first palette:** existing brand mark/wordmark and ochre are already shipped; brand-aligned dark pine keeps identity while shifting from paper editorial to terminal developer vibe.

### D3 — Page map (parallelisable)

| Route | Purpose | Primary visual |
|---|---|---|
| `#/` | What it is + brand hero + CTA | split hero + dashboard screenshot |
| `#/how-it-works` | How people should use it | pinned-chapters: serve → task → worker → review |
| `#/audiences` | Students / independents / teams | three audience bands, vision copy only |
| `#/architecture` | Controller, planes, one-writer | interactive weave / hub diagram |
| `#/providers` | Provider-neutral + dynamic worker selection | lane diagram: free/sub/metered/local |
| `#/platforms` | Linux / macOS / Windows | OS cards + honest Windows L0 note |
| `#/open-source` | Why OSS, Apache-2.0, no telemetry, free for everyone | licence + principles |
| `#/get-started` | Install path + GitHub CTAs | code block + README / First-10 links |

Shared chrome: skip link, brand mark, nav, footer. Shared components live under `src/components/`; route pages under `src/pages/`.

### D4 — Asset pipeline for real UI

Copy (do not invent) into `packages/website/public/product/`:

- `dashboard-1440-dark.png`
- `setup-detect-1440-dark.png`

from `docs/research/evidence/first-10-minutes-2026-12-11/`. Terminal animation: pure CSS/HTML mock (`TerminalStage`) typing a `dw serve` / task lease sequence — no GIF dependency required; optional short CSS-driven cursor blink.

### D5 — Messaging spine (copy source of truth)

Workers MUST quote only these facts:

1. Local-first single controller; your machine; no mandatory cloud / paid DevWeft subscription.
2. Multi-agent plan / build / review under one mission; human owns protected-branch merge.
3. Audiences: students, independent developers, professional teams (VISION).
4. Providers: free, subscription, metered, local — eligibility via catalogue + reviewed overlay; unknown price = paid.
5. Platforms: Linux, macOS, Windows considered; Windows sandbox L0 only.
6. Apache-2.0; no telemetry on product or marketing site.
7. CTAs: GitHub README + First 10 minutes on `docs/foundation`.

### D6 — Testing

Extend `packages/website/test/` with node:test assertions on: route presence, CTA absolute GitHub hrefs, DESIGN token presence in CSS, absence of font/analytics CDNs, at least one product image path, `prefers-reduced-motion` CSS rule exists. Keep `website:build` green.

### D7 — Branching

- Planning artifacts: this OpenSpec change on `docs/foundation`.
- Implementation: dedicated `website/premium-redesign` from `docs/foundation`; push that branch for website code.
- After review: merge website branch into `docs/foundation`; owner merges to `main` later. Publication remains owner-only.

## Risks / Trade-offs

- [Hash URLs less pretty than paths] → Mitigation: document in DEPLOY.md; static hosts need no rewrite.
- [Workers invent AI-slop copy] → Mitigation: DESIGN.md + messaging spine + skills list + acceptance quoting VISION only.
- [Screenshot licensing / freshness] → Mitigation: evidence already in-repo; caption credits one footer line only.
- [Motion a11y] → Mitigation: all animations gated by `prefers-reduced-motion`.
- [Taste-skill not in SKILLS.md Approved for OpenCode] → Mitigation: architect locks deal into DESIGN.md; workers use `frontend-ui-engineering` + DESIGN.md contract (do not auto-enable taste Stop hooks).

## Migration Plan

1. Approve this OpenSpec (lease-holder routine).
2. Create/push `website/premium-redesign`.
3. Implement foundation (tokens, shell, router) then parallel page tasks.
4. `npm run website:test` && `npm run website:build`; local preview `127.0.0.1:4173`.
5. Review → merge to `docs/foundation` → owner publish when ready.

## Open Questions

- None that block the task breakdown. Optional later: self-host IBM Plex woff2 vs system-only (default system-only for v1).
