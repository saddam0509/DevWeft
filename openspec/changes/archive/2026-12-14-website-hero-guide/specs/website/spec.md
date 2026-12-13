## ADDED Requirements

### Requirement: Home hero follows the brand guide

The home hero SHALL follow brand-guide section 02: a centred layout with an uppercase eyebrow, a heavy headline whose second line is accent-coloured, a CSS-only radial glow, then primary and secondary CTAs. A four-step ordered "How orchestration works" flow (Goal, Plan, Execute, Verify) and the product screenshot at full content width SHALL follow below. (MM-16)

#### Scenario: Hero and flow order

- **WHEN** the home route is rendered
- **THEN** the eyebrow, headline accent line and CTAs precede the flow list, and the screenshot frame follows the flow list

#### Scenario: Brand wordmark in the nav

- **WHEN** the primary navigation is rendered
- **THEN** the wordmark shows "Dev" in the ink colour and "Weft" in the accent colour in bold

## MODIFIED Requirements

### Requirement: Landing claims stay accurate and scoped

The landing page and every explainer route SHALL make only claims consistent with the product vision and README (local-first, open source, multi-provider, no mandatory paid DevWeft subscription), SHALL NOT promise permanent free third-party models or unverified capabilities, and SHALL lead with the centred brand-guide hero ("One workflow. Many agents." / "You stay in control.") and Get started / See it in action CTAs that resolve to in-repository docs from the static build. (DW-001, DW-024; ADR-028, ADR-035)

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
