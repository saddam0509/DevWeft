# Spec Delta — website

## ADDED Requirements

### Requirement: Verified product screenshot gallery

The marketing package SHALL ship at least six verified dark product screenshots under its public product assets directory, each copied from repository evidence packs (not invented or third-party stock), and SHALL reference them from explainer pages via a single assets module so the production build includes every listed file. (DW-001, DW-024; ADR-028, ADR-029)

#### Scenario: Gallery inventory meets minimum count

- **WHEN** the marketing package public product directory is listed
- **THEN** it contains at least six `.png` files whose basenames match entries in the assets module

#### Scenario: Assets module paths resolve in the production build

- **WHEN** the website production build completes
- **THEN** every path declared in the product assets module exists under the build output product directory

#### Scenario: Missing evidence file fails the test suite

- **WHEN** a listed product asset path has no corresponding file on disk
- **THEN** the documented website test suite fails before publication prep

### Requirement: Live HTML app-frame fragments

The marketing site SHALL include at least one live HTML UI fragment (not only a static image) inside an `app-frame` that shows recognisable product UI structure (task board, dashboard strip, or provider panel), with honest captions and no invented metrics, so developer visitors see working UI chrome without a running controller. (DW-003, DW-024; ADR-019)

#### Scenario: Live fragment marker present

- **WHEN** the home or how-it-works route markup is inspected
- **THEN** at least one element carries a `data-ui-fragment` attribute inside an `app-frame`

#### Scenario: Fragment stays readable under reduced motion

- **WHEN** `prefers-reduced-motion: reduce` applies
- **THEN** the live fragment remains fully visible in the DOM without requiring animation to reveal content

#### Scenario: No invented dashboard metrics

- **WHEN** text inside live UI fragments is sampled
- **THEN** it contains no star ratings, fake uptime percentages, or customer-count claims

### Requirement: TUI mission-control stage

The marketing site SHALL present a CSS/HTML TUI mission-control stage that visually communicates terminal/board work in progress (selection, tasks, local loopback), using only local package styles — no third-party GIF, video CDN, or external media host. (DW-003, DW-024; ADR-020, ADR-035)

#### Scenario: TUI stage ships in package source

- **WHEN** the marketing package components are listed
- **THEN** a TUI stage component exists and is rendered on the home or how-it-works route

#### Scenario: Progressive reveal respects reduced motion

- **WHEN** `prefers-reduced-motion: reduce` applies
- **THEN** the TUI stage shows its full static board content without staggered hide/show that would leave content empty for assistive tech

#### Scenario: No third-party media hosts

- **WHEN** TUI stage markup and linked resources are inspected
- **THEN** no `gif`, `giphy`, `tenor`, remote `mp4`/`webm` CDN, or external media URL is referenced

### Requirement: Dealt moments on explainer pages

Each non-home explainer route (how-it-works, audiences, architecture, providers, platforms, open-source, get-started) SHALL include exactly one dealt motion or interaction moment (pinned chapter, progressive reveal, or interactive lane/hub) that is disabled to a static equivalent under `prefers-reduced-motion: reduce`. (DW-024; ADR-035)

#### Scenario: Every explainer page declares a moment

- **WHEN** each explainer page source is inspected
- **THEN** it contains a `data-moment` attribute naming its dealt moment

#### Scenario: Reduced-motion static fallback

- **WHEN** the website CSS reduced-motion block is inspected
- **THEN** animations and transitions used by dealt moments are forced off and content remains in the DOM

#### Scenario: Home keeps hero enter without scroll-jacking

- **WHEN** the home route and global styles are inspected
- **THEN** hero entrance may use a one-shot enter attribute, and no scroll-jacking or parallax-on-text rules are present
