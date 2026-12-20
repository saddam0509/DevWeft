# Proposal

## Why

The website builds and tests pass, but visual review of the running site at desktop, tablet, and mobile widths shows responsive design problems: the mobile navigation is cramped and overlaps, hero buttons are too narrow side-by-side on phones, the hero SVG graphic does not scale down, step pills overflow horizontally, and padding is inconsistent. These issues make the site look unprofessional on small screens.

## What Changes

- Add a responsive layout requirement to the `website` capability covering mobile navigation (hamburger drawer), stacked full-width CTAs on small screens, scaling of hero and diagram visuals, and consistent container padding across breakpoints.
- Fix the CSS and components in `packages/website` to satisfy the new requirement.

## Capabilities

### Modified Capabilities

- `website`: add responsive layout and mobile navigation requirements.

## Impact

- **Code:** `packages/website/src/styles.css`, `packages/website/src/components/Nav.tsx`, `packages/website/src/components/Hero.tsx`, related pages.
- **Tests:** existing website test suite plus new responsive assertions.
- **Dependencies:** none.

## Traceability

- **PRD:** DW-001, DW-003, DW-024.
- **ADRs:** ADR-019, ADR-028, ADR-035.
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** website build/preview checks.
