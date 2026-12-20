## Context

The website builds and tests pass, but visual review shows responsive issues on mobile. The fixes are CSS and small component changes only; no new dependencies.

## Goals

- Mobile navigation: hamburger drawer toggling `.nav-links[data-open]`.
- CTAs stack and go full-width below 480px.
- Hero SVG and diagrams scale with `max-width: 100%`.
- Step pills wrap.
- Consistent container padding.

## Implementation

- Edit `packages/website/src/styles.css` media queries.
- Edit `packages/website/src/components/Nav.tsx` to add a hamburger toggle with state.
- Verify with Playwright screenshots at 390/768/1920.

## Risks

- Keep existing tests green.
