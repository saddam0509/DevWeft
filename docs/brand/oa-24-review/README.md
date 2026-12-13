# OA-24 brand derivatives: owner review draft (2026-12-13)

**Status:** awaiting owner review. Nothing here is wired into the website, the Web UI or the TUI yet. After approval, the next step is to wire these into the website's favicon, og:image and navigation, and into the Web UI's sidebar and favicon. That step also closes `brand-design-system` tasks 5.1 and 5.2.

**Open `review.html`** to see every asset on dark, light, grayscale and high-contrast surfaces, at 16–180px, beside the untouched original.

## Provenance

These are simplified original vector derivatives of the owner-supplied `DevWeft Logo.png`, drawn by hand as SVG paths.
- They are not traced or auto-vectorised, as DESIGN.md §02 requires. The original PNG is unchanged and remains the expressive primary mark.
- The wordmark letters are hand-drawn geometric strokes, so no third-party font is needed and there is no font licence question.
- Colours are DESIGN.md §03 tokens only: Midnight `#0B1026`, Electric `#2563EB`, Cyan `#22D3EE`, Teal `#14B8A6`, Violet `#8B5CF6`, Frost `#F5F8FF`; text `#F1F5FF` / `#101B30`; link `#80B2FF` / `#1D4ED8`.

## Assets

| File | Use |
|---|---|
| `emblem.svg` | Full woven D: three strands with nodes, Electric→Violet D. 32px and up |
| `emblem-small.svg` | Small-size woven D: solid D, two light strands over/under. 16–48px |
| `emblem-mono-dark.svg`, `emblem-mono-light.svg` | One-colour full emblem |
| `emblem-small-mono-dark.svg`, `emblem-small-mono-light.svg` | One-colour small emblem (strands cut out); legible at 16px |
| `wordmark-light.svg` | Light/white wordmark for dark surfaces ("Dev" text colour, "Weft" Cyan→link blue) |
| `wordmark-dark.svg` | Dark wordmark for light surfaces |
| `lockup-light.svg`, `lockup-dark.svg` | Emblem + wordmark, horizontal (header/sidebar, 128–180px) |
| `app-icon.svg`, `favicon.svg` | Midnight rounded square with the small emblem and optical padding |
| `png/app-icon-{16,24,32,48,64,128,256,512}.png` | App icon exports (transparent corners) |
| `png/og-image-1200x630.png` | Social preview: light lockup on Canvas `#090E1C` |

## Checks (rendered with Chromium via the installed Playwright)

- **16px:** the app icon and small emblem read as a woven D. The full emblem's one-colour form is noise at 16px, which is why the small variants exist.
- **Light and dark surfaces:** each surface has its own wordmark and lockup; no dark lettering sits on a dark surface.
- **Grayscale and high contrast** (black, white): the shapes stay distinct.
- **Clear space:** the emblem–wordmark gap in the lockups is 28 units against 16 required (25% of the 64-unit emblem).
- **Exports:** all eight PNG sizes exist and are square at the stated pixel sizes; og:image is 1200×630.

## Not done / limits

- **No ICO bundle.** Modern browsers take `favicon.svg` plus the PNGs.
- **No ASCII terminal emblem.** DESIGN.md §02 lists it as optional; the terminal keeps the text wordmark.
- **Checked by eye** on the rendered review sheet only; there are no automated tests for these images.
