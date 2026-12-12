## ADDED Requirements

### Requirement: Progressive terminal work-in-progress education

The marketing home (or a dedicated home section) SHALL present a terminal education surface that progressively reveals a local serve → lease → status → human-merge sequence depicting coding/agent work in progress, and under `prefers-reduced-motion: reduce` SHALL show the full sequence statically without progressive animation. (DW-001, DW-003, DW-024; ADR-019, ADR-035)

#### Scenario: Progressive reveal when motion is allowed

- **WHEN** the home route is rendered without a reduced-motion preference
- **THEN** the terminal education surface reveals the serve → lease → status → human-merge lines in order (CSS and/or small React), ending with a visible cursor cue, and does not load third-party GIF or video hosts

#### Scenario: Reduced-motion shows the full static sequence

- **WHEN** the home route is rendered with `prefers-reduced-motion: reduce`
- **THEN** every educational terminal line is visible at once with no progressive typing or staggered reveal animation

#### Scenario: Terminal copy stays vision-scoped

- **WHEN** the terminal education lines are inspected
- **THEN** they describe only local controller / lease / review / human merge behaviour consistent with VISION.md and README.md and do not invent metrics or paid upsells

### Requirement: Interactive provider and platform explainers

The providers route SHALL expose an interactive lane or step control that teaches free / subscription / metered / local provider classes and dynamic worker selection using only vision-aligned claims (unknown price counts as paid; no free-forever third-party promise). The platforms route SHALL expose an interactive or clearly structured OS honesty surface covering Linux, macOS, and Windows with Windows L0 / reduced-isolation stated explicitly. (DW-001, DW-024; ADR-021, ADR-023)

#### Scenario: Provider lane selection updates the explanation

- **WHEN** a keyboard or pointer user activates a provider class control (free, subscription, metered, or local)
- **THEN** the adjacent explanation updates to that class and states dynamic worker selection without promising permanent free third-party model availability

#### Scenario: Platforms state Windows honesty

- **WHEN** the platforms route is read
- **THEN** Linux, macOS, and Windows are all named, and Windows sandbox isolation is described as L0 / reduced relative to Linux L1 where that difference applies

#### Scenario: Provider and platform controls are keyboard reachable

- **WHEN** a keyboard user tabs through the providers and platforms interactive controls
- **THEN** each control receives visible focus and can be activated without a pointer

### Requirement: Production marketing surface has no placeholder routes

The production marketing SPA SHALL NOT render a PlaceholderPage (or equivalent “route not filled” scaffold) for any navigable destination listed in DESIGN.md; every listed hash route SHALL render its dedicated explainer page component. Dead placeholder modules and unused placeholder-only CSS blocks SHALL be removed from the package. (DW-001, DW-003, DW-024; ADR-019)

#### Scenario: Every DESIGN.md hash route resolves to a real page

- **WHEN** each hash listed in `packages/website/docs/DESIGN.md` is activated in the built SPA
- **THEN** the document shows that route’s dedicated page content and does not show a generic placeholder panel labelled as unfinished scaffolding

#### Scenario: Placeholder module is absent from the package

- **WHEN** the marketing package source tree is inspected for a PlaceholderPage module used by the router
- **THEN** no such placeholder route component remains wired into the router, and unused placeholder-only CSS selectors are not required for any live page

### Requirement: Architecture hub remains keyboard-complete

The architecture interactive hub SHALL remain operable by keyboard alone (step buttons or equivalent), announce the active step accessibly, and under reduced-motion SHALL not run decorative thread animation while keeping step selection functional. (DW-001, DW-003, DW-024; ADR-019, ADR-035)

#### Scenario: Keyboard step selection

- **WHEN** a keyboard user focuses and activates architecture step controls in order
- **THEN** the detail panel updates for each step and the active control exposes pressed or selected state

#### Scenario: Reduced-motion keeps selection without decorative motion

- **WHEN** `prefers-reduced-motion: reduce` is set on the architecture route
- **THEN** step selection still updates the detail panel and decorative thread motion (if any) does not run

## MODIFIED Requirements

### Requirement: Real product and terminal visuals

The marketing site SHALL show the product using verified local screenshots inside developer-chrome app frames (status strip and/or live-session cue allowed) and/or CSS/SVG terminal and UI mock surfaces that depict coding or agent work in progress, and SHALL NOT invent customer logos, testimonials, fake metrics, or third-party trademarks. (DW-001, DW-003, DW-024; ADR-028, ADR-035)

#### Scenario: At least one verified product screenshot ships

- **WHEN** the marketing package public or src assets are listed
- **THEN** at least one image file is present that is copied from a repository evidence path under `docs/research/evidence/` (or a documented derivative of such evidence), and the home or how-it-works route references it

#### Scenario: Terminal or live-work visual is present

- **WHEN** the how-it-works or home route markup is inspected
- **THEN** it includes a terminal-styled or UI-frame visual (CSS/SVG/HTML mock or screenshot) whose accessible name describes ongoing development or agent work

#### Scenario: Invented social proof is absent

- **WHEN** marketing routes are scanned for testimonial quotes, star ratings, or customer company logos
- **THEN** none are present

#### Scenario: App frames may show developer chrome without fake metrics

- **WHEN** a product screenshot app frame includes a status strip or live-session cue
- **THEN** that chrome does not display invented uptime percentages, user counts, or star ratings
