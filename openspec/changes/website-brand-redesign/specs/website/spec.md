# Spec Delta: website

## MODIFIED Requirements

### Requirement: Original brand assets ship with the site

The marketing package SHALL include original brand assets identifying "DevWeft" under Apache-2.0 with no third-party trademarks, derived honestly from the supplied original logo PNG (which SHALL remain byte-for-byte untouched in the repository and SHALL NOT be recoloured, re-glowed, stretched or reduced to a favicon); the first viewport SHALL present the brand as a hero-level signal rather than nav-only text, and dark surfaces SHALL use a text wordmark until an owner-approved simplified vector emblem exists, never the PNG's dark wordmark directly on a dark background nor the former pine/ochre mark SVGs. (DW-001, DW-003; ADR-028, MASTER MM-12/MM-16)

#### Scenario: Brand is visible without relying on navigation alone

- **WHEN** the built landing page's first viewport markup is inspected
- **THEN** the product name "DevWeft" appears as a primary brand element outside of a sole navigation label, as a text wordmark (or the expressive PNG inside a light inset), on the dark canvas

#### Scenario: No third-party logo dependency

- **WHEN** brand image sources on the landing page are listed
- **THEN** every brand mark resolves to a path inside the marketing package (or its public assets), not an external logo CDN

#### Scenario: Expressive PNG is untouched and light-surface only

- **WHEN** brand assets in the repository are inventoried after the redesign
- **THEN** the original PNG's recorded SHA-256 is unchanged, any use of it is confined to light neutral surfaces at hero/about sizes, and neither header nor hero references the former pine/ochre mark SVGs

### Requirement: Landing claims stay accurate and scoped

The landing page and every explainer route SHALL state only product claims consistent with the confirmed product vision and README (local-first, open source, multi-provider, no mandatory paid DevWeft subscription), SHALL NOT promise permanent free third-party model availability or unverified capabilities, and SHALL lead with the §05 hero ("One workflow. Many agents. You stay in control.") with Get started / See it in action CTAs. Its CTAs SHALL target public in-repository docs that resolve from the standalone production build. (DW-001, DW-003, DW-024; ADR-021, ADR-028, ADR-029, ADR-035)

#### Scenario: Vision-aligned supporting copy

- **WHEN** the home route supporting sentence is read
- **THEN** it reflects local-first multi-agent development without claiming guaranteed free forever provider access

#### Scenario: CTA points at in-repo guidance

- **WHEN** the primary CTA (Get started) is activated or its href is read from the built home or get-started route
- **THEN** it is an absolute HTTPS URL in the public repository (`https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md`) targeting the in-repository README on the integrated `docs/foundation` ref, not a paid upsell destination

#### Scenario: Secondary CTA points at in-repo guidance

- **WHEN** the secondary CTA (See it in action, linking the in-site how-it-works route) is activated or its href is read from the built home route
- **THEN** it resolves to `#/how-it-works` inside the marketing origin after a hash navigation, and the First 10 minutes guide stays linked from the get-started route as an absolute HTTPS URL to `docs/operations/FIRST-10-MINUTES.md` on the same integrated `docs/foundation` ref

#### Scenario: CTAs resolve from a dist-only hosted build

- **WHEN** the production website build output (`packages/website/dist/`) is served alone — without the repository checkout, local Markdown files, or repo-relative asset paths — and either CTA href is resolved
- **THEN** the Get started CTA resolves to its public in-repository documentation URL on `github.com` and does not resolve to a same-origin 404 path such as `/README.md` or `/docs/operations/FIRST-10-MINUTES.md`

#### Scenario: Relative or non-repo CTA hrefs are rejected

- **WHEN** the landing CTA hrefs in source or built output are inspected
- **THEN** neither external CTA uses a repo-relative href (`../../README.md`, `../../docs/operations/FIRST-10-MINUTES.md`), a same-origin absolute path, or a non-`github.com` external destination; the documented test suite fails if either regresses

#### Scenario: Explainer routes stay vision-scoped

- **WHEN** copy on how-it-works, audiences, architecture, providers, platforms, and open-source routes is sampled
- **THEN** each route’s claims remain within VISION.md/README.md and do not introduce unpaid-upsell destinations

#### Scenario: Product imagery is labelled by capture origin

- **WHEN** a product screenshot caption or adjacent note on the home route is read
- **THEN** it states the capture comes from the current build (real capture, not a fabricated mock), and no caption claims a version, OS exclusivity, or metric the capture does not show

## ADDED Requirements

### Requirement: Token-timed restrained motion

The marketing site SHALL animate only with the §09 duration tokens (fast 120ms hover, normal 180ms tabs/rails, reveal 320ms entrances, hero 650ms one-shot) and standard easing cubic-bezier(.2,.8,.2,1), preferring opacity/transform, and SHALL honour prefers-reduced-motion by disabling all animation and transition while keeping every control operable and all content in the DOM. (DW-021, DW-024; ADR-035, MASTER MM-16)

#### Scenario: Hero entrance runs once at hero duration

- **WHEN** the home route loads without a reduced-motion preference
- **THEN** the hero entrance completes once at the 650ms hero token and the woven-flow accent does not loop afterwards

#### Scenario: Reduced motion shows static content

- **WHEN** prefers-reduced-motion: reduce is set
- **THEN** every animation and transition is forced off, the hero and terminal/TUI sequences are fully visible and static, and step/lane/rail selection still works instantly

#### Scenario: Motion never gates content

- **WHEN** the built CSS is inspected for entrance rules
- **THEN** no rule hides content pending animation (no opacity:0 resting state on page content), so no-JS, print, and assistive-tech reads see the full page

### Requirement: Dark-surface text wordmark and light logo inset

The site chrome and hero SHALL present the brand on dark surfaces as a text wordmark ("DevWeft") in the display face, and SHALL confine the original expressive PNG to a light neutral inset card at hero/about size with clear space, never traced, recoloured, or reduced to a favicon. (DW-001, DW-003; ADR-028, MASTER MM-16)

#### Scenario: Header and footer use the text wordmark

- **WHEN** the built header and footer markup are inspected
- **THEN** each presents "DevWeft" as text (no pine/ochre mark SVG), and the header brand link still carries an accessible name

#### Scenario: PNG appears only in a light inset

- **WHEN** the home route is rendered
- **THEN** the original PNG, if present, sits inside a light neutral (Frost-surface) inset with padding, and the document favicon does not reference the PNG or the former mark SVGs

#### Scenario: Retired mark SVGs are listed for owner replacement

- **WHEN** the evidence note for this change is read
- **THEN** it names `public/brand/devweft-mark.svg` and `public/brand/devweft-wordmark.svg` as pending owner replacement by an approved simplified emblem / light wordmark
