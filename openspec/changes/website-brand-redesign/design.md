# Design: website-brand-redesign (R-J01)

## Context and authority

Root `DESIGN.md` §01 (brand strategy: "Intelligent orchestration. Human
simplicity." / tagline "One workflow. Many agents. You stay in control."),
§02 (logo rules), §05 (website narrative + motion), §09 (motion tokens),
§10 (WCAG 2.2 AA gates). Site contract `packages/website/docs/DESIGN.md`
(R-G01 lock) already points at the canonical `brand.tokens.json` `--p-*`
projection; this change consumes those tokens unchanged. UX input:
`docs/research/evidence/ux-research-2026-12-13/REPORT.md` (personas P1–P3,
journeys J1 first-10-minutes / J2 review / J3 quota+sandbox recovery,
pain map OP-1…OP-10). Previous premium pass `task/m17-website-premium-vibe`
(f240e20) was read for structure ideas only; its IBM Plex fonts and old
palette are not reused.

## Decisions

### D1 — Text wordmark on dark; PNG only in a light inset (§02)

- Header (`Nav.tsx`), hero brand signal (`Home.tsx`) and footer
  (`Footer.tsx`) render "DevWeft" as text in the display face on the dark
  canvas. No `<img>` mark in the header or hero any more.
- The former pine/ochre SVGs (`public/brand/devweft-mark.svg`,
  `devweft-wordmark.svg`) are not deleted (owner asset decision) and not
  referenced by header/hero/footer/favicon/OG. They are listed in the
  evidence note as pending owner replacement.
- The original PNG (`public/DevWeft Logo.png`, SHA-256 pinned by
  `brand-parity.test.ts`) may appear once on Home inside a Frost-surface
  inset card (`--logo-inset-bg` local token = light canvas `#F5F7FC` from
  the canonical light theme, with dark text), min-width clear space, at
  hero size. Never traced, never recoloured, never a favicon.
- Favicon: an inline SVG data URI with a token-coloured rounded square and
  a "D" glyph is **not** used either — that would invent an emblem. Instead
  the favicon is removed from `index.html` until an owner-approved emblem
  exists (browsers fall back to no icon; no wrong art ships). OG image
  likewise drops the old mark SVG reference and omits `og:image` until an
  approved derivative exists. This is the honest §02 reading: "do not
  misrepresent it as one [an editable SVG]" and "no favicon reduction".

### D2 — §05 narrative, claims unchanged

Home hero becomes: text wordmark signal → H1 "One workflow. Many agents.
You stay in control." → subhead §05 → existing hard-fact line (single local
controller / no paid DevWeft subscription; pinned by tests) → CTAs
"Get started" (README, absolute) + "See it in action" (`#/how-it-works`).
The First 10 minutes guide remains the secondary on GetStarted/OpenSource
(pinned by `open-source-get-started.test.ts`); Home's second CTA changes
label+target only, claims untouched. Below-fold order follows §05:
problem→solution woven diagram, product tour fragments (existing UiFragment
+ real captures, now labelled "Captured from the current build"), terminal
progressive reveal, principles. No invented numbers, testimonials or
capabilities; OP-2 (first-use glosses) is honoured by keeping existing
plain-language step copy (serve/lease/awaiting-review glossed in place).

### D3 — Motion is token-timed CSS only (§09)

New `--motion-*` custom properties mirror `brand.tokens.json` motion
(120/180/240/320/650ms + standard easing) and are consumed by:
- hero enter: `650ms` one-shot (`hero` token), opacity/transform only;
- woven-flow accent: one-shot reveal (no competing loop) — existing
  terminal/TUI staggers retimed to the `reveal` token cadence;
- tab/rail/step transitions: `180ms` (`normal`);
- hover lifts: `120ms` (`fast`).
All entrances start visible in the DOM (animation `both` from a keyframe,
never a resting `opacity:0`), and the existing global
`prefers-reduced-motion: reduce` kill-switch plus per-block overrides force
`animation:none !important; transition:none !important`. Functionality
(step buttons, lane buttons, rail, nav toggle) is markup-driven, so reduced
motion loses nothing.

### D4 — Accessibility (§10) is preserved, not re-litigated

Skip link, single `<main>`, labelled nav, real `<button>`s with
`aria-pressed`, `aria-live` detail panels, visible 2px focus, 44px targets
and hash-route focus-to-heading all stay. Contrast pairs are the canonical
dark pairs verified by R-G01 parity/contrast checks; the light inset uses
canonical light text-primary on light surface (≥4.5:1). No colour-alone
status: existing state chips keep text labels.

## Open questions settled

- **Favicon/OG image without an emblem?** → Omit both references; shipping
  the old pine mark or a traced PNG would violate §02. Owner-approved
  emblem (later) restores them.
- **Home secondary CTA target?** §05 says "See it in action"; test-pinned
  First-10-minutes URL stays on GetStarted/OpenSource. Home secondary
  becomes the in-site `#/how-it-works` tour (real product capture there).
  The living-spec scenario is MODIFIED accordingly.
- **Keep the woven SVG diagram?** Yes — retimed to token motion, colours
  already canonical (R-G01); it is the §05 "small labeled graph" for
  connect→…→verify at marketing fidelity.

## Risks

- Brand-visual guards (`home-terminal.test.ts`, `landing.test.ts`) pin the
  old mark SVG in Nav/Home — updated in this change to pin the text
  wordmark + light-inset PNG (the task explicitly permits test updates to
  keep guards truthful; claim guards are untouched).
- Removing `og:image`/favicon is a visible metadata change; accepted as the
  honest interim (see D1) and recorded for the architect/owner.
