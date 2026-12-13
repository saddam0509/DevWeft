# Spec Delta: website

## MODIFIED Requirements

### Requirement: Original brand assets ship with the site

The marketing package SHALL include original brand assets identifying "DevWeft" under Apache-2.0 with no third-party trademarks, derived honestly from the supplied original logo PNG (which SHALL remain byte-for-byte untouched in the repository and SHALL NOT be recoloured, re-glowed, stretched or reduced to a favicon); the first viewport SHALL present the brand as a hero-level signal rather than nav-only text, and dark surfaces SHALL use the light wordmark derivative or a text wordmark, never the PNG's dark wordmark directly on a dark background. (DW-001, DW-003; ADR-028, MASTER MM-12)

#### Scenario: Brand is visible without relying on navigation alone

- **WHEN** the built landing page's first viewport markup is inspected
- **THEN** the product name "DevWeft" appears as a primary brand element outside of a sole navigation label, backed by an inline or linked original brand asset from the package (simplified emblem or light wordmark derivative, or the expressive PNG inside a light inset)

#### Scenario: No third-party logo dependency

- **WHEN** brand image sources on the landing page are listed
- **THEN** every brand mark resolves to a path inside the marketing package (or its public assets), not an external logo CDN

#### Scenario: Expressive PNG is untouched and light-surface only

- **WHEN** brand assets in the repository are inventoried after adoption
- **THEN** the original PNG's recorded SHA-256 is unchanged, and any use of it is confined to light neutral surfaces at hero/about sizes

### Requirement: Design system contract for the marketing site

The marketing package SHALL ship a `DESIGN.md` that locks the shared brand design tokens (supplied primitives Midnight/Electric/Cyan/Teal/Violet/Frost, dark and light semantic roles, status colours, type stacks, radius, spacing and motion) from the single canonical token source shared with the Web UI and TUI, superseding the former pine/ochre lock and its violet ban; the built CSS SHALL define custom properties generated from or mechanically checked against that source, and no third-party font CDN or analytics SHALL be used. (DW-001, DW-003, DW-021; ADR-019, ADR-028, ADR-035, ADR-036)

#### Scenario: DESIGN.md documents the locked tokens

- **WHEN** `packages/website/docs/DESIGN.md` is read
- **THEN** it lists the brand primitive hex values, dark/light background, surface, ink, muted and accent values, display/body/mono font stacks with approved fallbacks, radius and spacing steps, and an explicit ban on third-party font CDNs and analytics — and no longer bans violet brand accents

#### Scenario: Built CSS carries the design tokens

- **WHEN** the production CSS for the marketing site is inspected
- **THEN** it defines CSS custom properties matching the canonical source's background, surface, ink and accent values (allowing equivalent hex/rgb notation), and the former pine/ochre values (`#0c1210`, `#d9a441`) no longer appear as brand tokens

#### Scenario: No third-party font or analytics network calls in source

- **WHEN** marketing HTML/CSS/JS sources and the production build are scanned for `fonts.googleapis.com`, `fonts.gstatic.com`, and common analytics script hosts
- **THEN** none are present

#### Scenario: Contrast holds on the marketing surface

- **WHEN** the shared automated contrast check runs over the website's rendered text pairs in both themes
- **THEN** every normal-text pair meets 4.5:1 and every large-text/UI-boundary pair meets 3:1 (WCAG 2.2 AA)
