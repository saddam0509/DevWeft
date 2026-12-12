# DevWeft marketing site — design contract

Status: locked for M14 (`website-premium-redesign`, #108).  
Kind: **software** / developer-tool / AI multi-agent platform.  
Bar: figma.com / x.ai clarity — real product UI, one system, no AI-slop.

Workers MUST follow this file. If copy or layout conflicts with this contract, this file wins over improvisation. Product claims MUST stay inside `docs/product/VISION.md` and root `README.md`.

## Brand and colour

Dark terminal pine + existing ochre accent (keeps shipped SVG mark/wordmark identity).

| Token | Hex | Use |
|---|---|---|
| `--p-bg` | `#0c1210` | page ground |
| `--p-surface` | `#151c18` | panels, cards, app frames |
| `--p-ink` | `#e8f0e9` | primary text |
| `--p-muted` | `#8a9a8e` | secondary text |
| `--p-accent` | `#d9a441` | CTA fill, focus rings, highlights |
| `--p-accent-ink` | `#0c1210` | text on accent |
| `--p-line` | `#2a3830` | hairlines |

**Banned:** violet/lavender accents; cream+terracotta editorial; purple gradients; glow stacks; neon; emoji decoration; generic “AI neural” stock art.

## Typography

| Role | Stack |
|---|---|
| Display / body | `"IBM Plex Sans", system-ui, sans-serif` |
| Mono / CTAs / code | `"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace` |

Display weight 500; tracking ≈ `-0.025em` at hero sizes.  
**No** `fonts.googleapis.com` / `fonts.gstatic.com` (ADR-035). Optional later: self-host Apache-2.0 IBM Plex woff2 under `public/fonts/` with licence notice — not required for v1.

## Shape and controls

- Radius: **sharp** — controls 4px, frames 6px. No pill CTAs.
- Buttons: solid accent primary; tonal/ghost secondary. Hover: 2px lift or background step; press darker. Focus: 2px ochre outline offset 2px.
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

- Use `public/product/dashboard-1440-dark.png` and `setup-detect-1440-dark.png` (copied from first-10-minutes evidence).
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
- [ ] No violet; tokens match table above
- [ ] No Google Fonts / analytics
- [ ] App-frame chrome shows a status strip / live cue only — no invented counts, uptime, or ratings; terminal stays static-visible under reduced-motion
- [ ] Claims ⊆ VISION/README
- [ ] CTAs absolute GitHub URLs
- [ ] Reduced-motion respected
- [ ] `npm run website:test` and `website:build` green

## Skills for implementers

OpenCode workers: `frontend-ui-engineering` (compatible), OpenSpec apply skill when ticking tasks, `graphify` before exploring product packages. Do **not** invent dependencies. Do **not** enable unreviewed taste-skill Stop hooks — this DESIGN.md already encodes the deal.
