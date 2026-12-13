# DevWeft marketing site — design contract

Status: locked for R-G01 (`brand-design-system`, MASTER MM-12); supersedes the M14 pine/ochre lock.  
Kind: **software** / developer-tool / AI multi-agent platform.  
Bar: figma.com / x.ai clarity — real product UI, one system, no AI-slop.

Workers MUST follow this file. If copy or layout conflicts with this contract, this file wins over improvisation. Product claims MUST stay inside `docs/product/VISION.md` and root `README.md`.

## Brand and colour

Single design system: one canonical token source at repo-root `brand.tokens.json` (supplied brand `DESIGN.md` §03–04), shared with the Web UI and TUI. The `:root` custom properties in `src/styles.css` are a checked projection of that source (dark theme below); a parity test fails on drift. The former pine/ochre values and the violet ban are retired — Violet is a brand primitive reserved for AI/architecture accents.

Brand primitives (canonical):

| Primitive | Hex | Reserved role |
|---|---|---|
| Midnight | `#0B1026` | brand ink, dark foundation |
| Electric | `#2563EB` | primary brand action |
| Cyan | `#22D3EE` | connected pathways and emphasis |
| Teal | `#14B8A6` | collaboration accent |
| Violet | `#8B5CF6` | AI/architecture accent (decorative; never normal text — 4.11–4.23:1 on the surfaces) |
| Frost | `#F5F8FF` | light foundation |

Site token projection (dark theme shipped by the site):

| Token | Hex | Use |
|---|---|---|
| `--p-bg` | `#090E1C` | page ground (dark canvas) |
| `--p-surface` | `#111A2C` | panels, cards, app frames (dark surface) |
| `--p-ink` | `#F1F5FF` | primary text (dark text-primary) |
| `--p-muted` | `#8597B5` | secondary/muted text (dark text-muted) |
| `--p-accent` | `#2563EB` | CTA fill, focus rings, highlights (Electric action) |
| `--p-accent-ink` | `#FFFFFF` | text on accent (action foreground) |
| `--p-line` | `#2A3852` | hairlines (dark border/decorative) |
| `--p-accent-hover` | `#1D4ED8` | CTA hover derivative (white label 6.70:1) |
| `--p-accent-pressed` | `#1E40AF` | CTA pressed derivative (white label 8.72:1) |

Dark semantic roles (canonical, beyond the projection above): raised `#18243B`, control border `#687B9B`, text-secondary `#A9B7D0`, link `#80B2FF`, focus `#67E8F9`. Light semantic roles (canonical `brand.tokens.json`, for the shared record): canvas `#F5F7FC`, surface `#FFFFFF`, raised `#EAF0FA`, border/decorative `#CFD8E8`, control border `#64748B`, text-primary `#101B30`, text-secondary `#46566F`, text-muted `#586A83`, action fill `#2458CC`, action foreground `#FFFFFF`, link `#1D4ED8`, focus `#1D4ED8`. Status colours (running/ready/verified/review/waiting/failed/idle/unknown) come from the same canonical mapping and are always paired with a symbol and a text label, never colour alone. The site ships the dark theme only; light values are locked here and in the canonical source for the follow-on redesigns.

**Banned:** cream+terracotta editorial; purple gradients as decoration; glow stacks; neon; emoji decoration; generic “AI neural” stock art. (Violet *brand* accents are no longer banned — see the primitive table.)

## Typography

| Role | Stack |
|---|---|
| Display / body | `Geist, Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` |
| Mono / CTAs / code | `Geist Mono, JetBrains Mono, ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace` |

Display weight 500; tracking ≈ `-0.025em` at hero sizes. Geist is named first per brand §04 but is **not bundled** in R-G01 (OFL-1.1 verified upstream; self-hosting is a separate licence-reviewed follow-on) — runtime resolves to Inter/system-ui today.  
**No** `fonts.googleapis.com` / `fonts.gstatic.com` (ADR-035), no analytics.

## Shape and controls

- Radius: controls 6px, frames/panels 10px, marketing cards 16px. No pill CTAs.
- Buttons: solid accent primary; tonal/ghost secondary. Hover: 2px lift or background step; press darker. Focus: 2px brand outline offset 2px.
- Max content width: 72rem; equal left/right edges via `.wrap`.
- One section ≈ one viewport at 1440×900; hero alone on first screen.

## Layout deal

- Hero: **split** — text left, product UI / terminal right (`app-frame`).
- Nav: labelled destinations (home, How it works, Audiences, Architecture, Providers, Platforms, Open source, Get started). Mobile: full-width menu, 44px targets.
- Footer: columns — product links, GitHub, Apache-2.0, “No tracking on this site”.
- Moments: (1) counter-rolls only on real README facts (e.g. open source / local-first — never fake metrics); (2) pinned-chapters on How it works; (3) progressive terminal reveal (M15-02). Under `prefers-reduced-motion: reduce`, all motion off / static.

## Routes (hash)

| Hash | Page | One idea |
|---|---|---|
| `#/` | Home | What DevWeft is + CTA |
| `#/how-it-works` | How it works | serve → plan → worker → review |
| `#/audiences` | Audiences | students / independents / teams |
| `#/architecture` | Architecture | local controller, one writer, planes |
| `#/providers` | Providers | free / sub / metered / local + dynamic selection |
| `#/platforms` | Platforms | Linux, macOS, Windows (+ Windows L0 honesty) |
| `#/open-source` | Open source | Apache-2.0, no telemetry, free for everyone |
| `#/get-started` | Get started | GitHub README + First 10 minutes |

## Messaging spine (only these claims)

1. Local-first single controller on your machine; no mandatory cloud or paid DevWeft subscription.
2. Many agents, one mission: plan / build / review; human owns protected-branch merge.
3. Audiences: students, independent developers, professional teams.
4. Provider-neutral: free, subscription, metered, local; unknown price counts as paid; no free-forever third-party promise.
5. Linux, macOS, Windows considered; Windows sandbox is L0 / reduced isolation.
6. Apache-2.0 open source; no telemetry on product or this site.
7. CTAs: `https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md` and `.../docs/operations/FIRST-10-MINUTES.md`; repo link `https://github.com/saddam0509/DevWeft`.

## Visuals

- Gallery: at least six verified dark 1440 PNGs under `public/product/`, each copied unchanged from a repository evidence pack (never invented or third-party stock) and referenced through `src/assets.ts` (`PRODUCT_ASSETS`): `dashboard-1440-dark.png` and `setup-detect-1440-dark.png` (first-10-minutes-2026-12-11 evidence); `tasks-1440-dark.png`, `providers-1440-dark.png`, `settings-1440-dark.png`, `command-palette-1440-dark.png` (`ui-m9-01/` evidence). Keys: `dashboardDark`, `setupDetectDark`, `tasksDark`, `providersDark`, `settingsDark`, `commandPaletteDark`. Light / 390 variants stay in the evidence packs. Captions name the screen without version, OS-exclusivity, or metric claims.
- Live fragment: `src/components/UiFragment.tsx` renders live HTML product UI inside `app-frame` chrome with `data-ui-fragment="task-board"` (M16), so visitors see a task board without running the controller. Label it illustrative local UI; show only honest local structure (columns, lanes, states) — no fake metrics, percentages, counts, uptime, or ratings — and keep captions beside the real PNGs.
- TUI stage: `src/components/TuiStage.tsx` renders a CSS/HTML TUI mission-control board with `data-tui-stage` (M16) — columns, a selected row, and a status strip — with a progressive CSS stagger and a muted live cue. This local CSS motion is the approved substitute for a GIF: the full board stays in the DOM from first paint and is static under `prefers-reduced-motion: reduce`. **Ban third-party GIF hosts outright** (no Giphy/Tenor or any external GIF/video/CDN host); small locally generated media only if a later change approves it.
- TerminalStage: CSS/HTML mock of CLI work in progress — not a third-party GIF host.
  Progressive terminal (M15-02): the serve → lease → status → human-merge lines reveal in order via a CSS stagger (`--terminal-step` delay) ending in a cursor cue; the full sequence stays in the DOM from first paint, so assistive tech and no-JS/print reads never wait on animation. The visible step list (`terminal-steps`) mirrors the same order.
- App-frame chrome: optional `app-frame-bar` status strip with a muted live cue (“local · loopback”) above the real screenshot; keep captions honest, never apologise, never invent.
- No testimonials, star ratings, customer logos, or invented numbers.
- No captions under images apologising for them; one footer credit line if needed.

## Motion

- Hero enter once on load.
- Hover responses on links, buttons, linked frames.
- Terminal: progressive line stagger when motion is allowed; full sequence static under `prefers-reduced-motion: reduce` (no typing loop, no GIF, no third-party media, no canvas).
- Architecture diagram: hover or step control; static when reduced-motion.
- No scroll-jacking, no parallax text, no tilt.

## Anti-slop checklist (gate before finish)

- [ ] First screen: brand + what it is + one hard fact + CTA + real UI
- [ ] Tokens match the canonical `brand.tokens.json` projection above (Violet only in its reserved decorative role)
- [ ] No Google Fonts / analytics
- [ ] App-frame chrome shows a status strip / live cue only — no invented counts, uptime, or ratings; terminal stays static-visible under reduced-motion
- [ ] Claims ⊆ VISION/README
- [ ] CTAs absolute GitHub URLs
- [ ] Reduced-motion respected
- [ ] `npm run website:test` and `website:build` green

## Skills for implementers

OpenCode workers: `frontend-ui-engineering` (compatible), OpenSpec apply skill when ticking tasks, `graphify` before exploring product packages. Do **not** invent dependencies. Do **not** enable unreviewed taste-skill Stop hooks — this DESIGN.md already encodes the deal.
