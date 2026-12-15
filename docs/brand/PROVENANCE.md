# DevWeft brand derivatives — provenance and verification (R-J12)

Scope: `brand-design-system` tasks 5.1 + 5.2 (OpenSpec change
`brand-design-system`, requirement "Honest derivative logo assets").
Task 5.3 (original PNG integrity) was already complete and is untouched.

## Provenance

The assets under `packages/website/public/brand/` are **simplified
original artwork**, hand-drawn as SVG paths from the woven-D concept of
the owner-supplied `DevWeft Logo.png`. They are **not traced** (no
auto-vectorisation, no potrace), not recoloured from the PNG, and no
asset claims to be an editable SVG of the PNG. The wordmark letters are
hand-drawn geometric strokes (no third-party font, no font licence
question). Colours are the DESIGN.md §03 brand tokens only: Midnight
`#0B1026`, Electric `#2563EB`, Cyan `#22D3EE`, Teal `#14B8A6`, Violet
`#8B5CF6`, Frost `#F5F8FF`; text `#F1F5FF` / `#101B30`; link `#80B2FF` /
`#1D4ED8`.

Draft source artwork: `docs/brand/oa-24-review/` (2026-12-13 owner-review
draft). The shipped files adapt that draft: provenance comments updated
to point here, and the full-size emblem / monochrome variants padded to
an 88-unit canvas (`viewBox="-12 -12 88 88"`) so measured clear space is
≥25% on every axis (the draft's 64-unit canvas failed that on measured
ink — see below). The draft's 16px app-icon PNG was fully transparent;
all eight PNG exports were re-rendered from the shipped `app-icon.svg`
with headless Chromium (Playwright, already installed; no new deps).

## Assets (packages/website/public/brand/)

| File | Use |
|---|---|
| `emblem.svg` | Full woven D (three strands + nodes), 32px and up |
| `emblem-small.svg` | Small-size woven D (solid D, two light strands), 16–48px |
| `emblem-mono-dark.svg`, `emblem-mono-light.svg` | One-colour full emblem (Midnight / Frost) |
| `emblem-small-mono-dark.svg`, `emblem-small-mono-light.svg` | One-colour small emblem, legible at 16px |
| `wordmark-light.svg` | Light wordmark for dark surfaces |
| `wordmark-dark.svg` | Dark wordmark for light surfaces |
| `lockup-light.svg`, `lockup-dark.svg` | Horizontal emblem + wordmark (header/sidebar) |
| `app-icon.svg`, `favicon.svg` | Midnight rounded square, small emblem optically padded |
| `app-icon-{16,24,32,48,64,128,256,512}.png` | App-icon exports (task 5.2) |

## Verification (headless Chromium via installed Playwright, 2026-12-15)

Rendered each SVG at 256px height on light/dark surfaces and at 16px
height on light, dark, grayscale, and high-contrast (black/white)
surfaces; measured ink presence and bounding boxes with PIL.

- **16px legibility:** colour emblem, small emblem, wordmarks, lockups
  and app icon all carry ink distinct from every surface at 16px
  (e.g. emblem-small: 98–121 ink px per surface; app-icon: 85–252).
  Monochrome variants are by design invisible on their matching surface
  (dark ink on black, light ink on white) and distinct on all others —
  each ships in the pair matching its intended surface.
- **Clear space (≥25% of artwork on each axis):** measured ink bboxes —
  full emblem 56×50.9 units in the 88-unit canvas (fractions 0.57 / 0.73);
  small emblem 45.5×48 in 64 (0.41 / 0.33); small mono 42×48 in 64
  (0.52 / 0.33). Lockup emblem→wordmark gap is 31 units ≥ 16 (25% of the
  64-unit emblem). Wordmark/lockup ink spans nearly the full canvas
  width by design (they are wide lockups, not square marks); vertical
  clear space is 0.33 (wordmark) / 0.27 (lockup).
- **App-icon exports (5.2):** all eight PNGs square at their stated size;
  inner mark (distinct from the Midnight tile) measures 10×10px at 16px
  up to 296×312px at 512px, padding fraction 0.60–0.73 — optical padding
  holds at every size and the 16px export is legible.
- **Automated checks:** `packages/website/test/brand-derivatives.test.ts`
  pins existence, provenance comments, one-colour variants, viewBox
  clear-space geometry and PNG IHDR sizes; `npm run website:test` and
  `openspec validate brand-design-system --strict` pass (see task report).

## Limits

- No ICO bundle (modern browsers take `favicon.svg` + PNGs).
- Nothing is wired into pages yet — wiring (favicon/og/navigation) is a
  follow-on step after owner review of the OA-24 draft.
- Render evidence above is from this worker's Chromium run; re-run the
  same procedure if artwork changes.
