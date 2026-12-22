# Website review — 2026-12-22 (lead architect)

Build: `packages/website` at `752aa3c` (identical on `website` @ `db82df8`), `vite build`, preview on loopback, Playwright full-page captures at 1440×900 and 390×844 with reduced motion. Zero console errors on all nine routes. Owner verdict: "This is a mess." This review agrees and records why, so the rebuild is measured against it.

## Page lengths (desktop / mobile, px)

Home 15 270 / 19 986 · Product tour 7 439 / 9 079 · How it works 4 696 / 5 950 · Learn 4 513 / 8 858 · For students 2 776 · For professionals 2 731 · Get started 2 671 · Open source 1 372 · Security & honesty 1 147.

## Findings

1. **The home page is the whole site.** Problem, relay, why, idea, see-it-work, walkthrough, recorded chapters, TUI, students, professionals, trust and install all sit on one 15 k px page; the eight sub-pages repeat the same blocks. No narrative priority, no single call to action.
2. **The same screenshot four times.** One small, low-contrast Overview capture appears in the hero, "See it work", the walkthrough and the chapter player. It is unreadable at the rendered size and shows a broken Web UI timeline axis (overlapping date labels) — a product defect advertised on the landing page.
3. **Unfinished work shipped as content.** Chapter tabs labelled `PLANNED`, "the recorded walkthrough is not yet encoded … this frame stays empty", a `Planned` TUI panel. Honest, but it reads as an unfinished product.
4. **Disclaimer noise.** "Illustration", "synthetic", "fictional", "routes are illustrative" captions under nearly every block. Honesty belongs in one clear place, not as a caption on every figure.
5. **The same idea drawn twice.** The goal → architect → workers → review flow is a large interactive diagram and, directly under it, a smaller duplicate card.
6. **Inconsistent layout and type.** Body copy in a ~60 % column with an empty right side while figures span full width; monospace used for display labels ("Provider A" at headline size) beside the sans UI; cards stack edge to edge with no rhythm.
7. **Weak hero.** Three thin lines converging on a dot do not show the product. The product belongs in the first viewport.
8. **Install is a source build.** "Get started" shows `npm ci`, `alias dw=node …/main.ts`, `DEVWEFT_HOME=$(mktemp -d)`. The real product is a single executable (`devweft start`).
9. **Navigation overload.** Nine top-level items; Home already contains most of them.

## Direction for the rebuild (after the product passes M01–M04)

- Six routes at most: Home, Product, How it works, Students, Get started, Open source (security/honesty as one Trust section).
- Home: hero with a large real Web UI capture of a live project + one-line value + `devweft start` CTA; three proof points (parallel workers, failover and continuation, you approve every merge), each with a real capture; a real TUI capture; install. Target ≤ 5 000 px desktop.
- Real captures only, from the installed build during M01–M04 (Web UI at 1440 wide, 2× DPR; TUI rendered from a real PTY), cropped to the point being made. No placeholders; what is not shipped is absent.
- One type system from DESIGN.md / brand tokens: sans for UI and display, mono only for commands and code; 12-column grid; consistent section rhythm.
- Honesty kept: one Trust section stating limits plainly; captions only where a figure could mislead.
- Accessibility and performance gates as today (website tests, reduced motion, bundle budget).
