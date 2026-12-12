# website Specification

## Purpose

Public marketing website and original brand assets for DevWeft: a private React static build suitable for free hosting, not embedded in the SEA product binary.

## Requirements

### Requirement: Private marketing package builds a static site

The repository SHALL provide a private npm workspace package dedicated to the public marketing website whose production build emits static files suitable for free static hosting, and whose output SHALL NOT be copied into the SEA product binary. (DW-001, DW-024; ADR-019, ADR-028, ADR-029)

#### Scenario: Production build succeeds locally

- **WHEN** a developer runs the documented website production build command from a clean install of the workspace
- **THEN** the command exits 0 and writes an `index.html` entry under that package's build output directory

#### Scenario: SEA does not embed the marketing build

- **WHEN** the SEA packaging path selects browser assets to embed
- **THEN** it selects only the product web UI package output and does not include the marketing website build output

### Requirement: Original brand assets ship with the site

The marketing package SHALL include original SVG brand assets (at least a wordmark or mark identifying "DevWeft") under Apache-2.0 with no third-party trademarks, and the first viewport SHALL present the brand as a hero-level signal rather than nav-only text. (DW-001, DW-003; ADR-028)

#### Scenario: Brand is visible without relying on navigation alone

- **WHEN** the built landing page's first viewport markup is inspected
- **THEN** the product name "DevWeft" appears as a primary brand element outside of a sole navigation label, backed by an inline or linked original SVG asset from the package

#### Scenario: No third-party logo dependency

- **WHEN** brand image sources on the landing page are listed
- **THEN** every brand mark resolves to a path inside the marketing package (or its public assets), not an external logo CDN

### Requirement: Landing claims stay accurate and scoped

The landing page SHALL state only product claims consistent with the confirmed product vision and README (local-first, open source, multi-provider, no mandatory paid DevWeft subscription), and SHALL NOT promise permanent free third-party model availability or unverified capabilities. Its CTAs SHALL target public in-repository docs that resolve from the standalone production build. (DW-001, DW-003, DW-024; ADR-021, ADR-028, ADR-029, ADR-035)

#### Scenario: Vision-aligned supporting copy

- **WHEN** the landing page supporting sentence is read
- **THEN** it reflects local-first multi-agent development without claiming guaranteed free forever provider access

#### Scenario: CTA points at in-repo guidance

- **WHEN** the primary CTA (Get started) is activated or its href is read from the built landing page
- **THEN** it is an absolute HTTPS URL in the public repository (`https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md`) targeting the in-repository README on the integrated `docs/foundation` ref, not a paid upsell destination

#### Scenario: Secondary CTA points at in-repo guidance

- **WHEN** the secondary CTA (First 10 minutes guide) is activated or its href is read from the built landing page
- **THEN** it is an absolute HTTPS URL in the public repository targeting `docs/operations/FIRST-10-MINUTES.md` on the same integrated `docs/foundation` ref, not a paid upsell destination

#### Scenario: CTAs resolve from a dist-only hosted build

- **WHEN** the production website build output (`packages/website/dist/`) is served alone — without the repository checkout, local Markdown files, or repo-relative asset paths — and either CTA href is resolved
- **THEN** each CTA resolves to its public in-repository documentation URL on `github.com` and does not resolve to a same-origin 404 path such as `/README.md` or `/docs/operations/FIRST-10-MINUTES.md`

#### Scenario: Relative or non-repo CTA hrefs are rejected

- **WHEN** the landing CTA hrefs in source or built output are inspected
- **THEN** neither CTA uses a repo-relative href (`../../README.md`, `../../docs/operations/FIRST-10-MINUTES.md`), a same-origin absolute path, or a non-`github.com` external destination; the documented test suite fails if either regresses

### Requirement: Free-host instructions without publication

The repository SHALL document how to deploy the marketing build to at least one free static host (for example GitHub Pages or Cloudflare Pages) as owner-operated steps, without performing publication from CI or agents. (DW-024; ADR-028, ADR-035)

#### Scenario: Documented deploy steps exist

- **WHEN** an owner follows the free-host instructions after a successful website production build
- **THEN** the document names the build artifact directory, the host option(s), and that publication remains an owner action

#### Scenario: No telemetry on the marketing site

- **WHEN** the marketing site source and built HTML are scanned for third-party analytics or telemetry scripts
- **THEN** none are present (ADR-035)

### Requirement: Accessible document structure

The marketing landing page SHALL expose a single main landmark, a descriptive document title including "DevWeft", and text alternatives for meaningful brand images. (DW-003, DW-024; ADR-019)

#### Scenario: Main landmark and title

- **WHEN** the built landing page is inspected
- **THEN** it has exactly one `main` landmark (or `role="main"`) and a `title` containing "DevWeft"

#### Scenario: Brand image alternative text

- **WHEN** a meaningful brand `<img>` is present
- **THEN** it has non-empty alternative text; decorative SVGs MAY use an accessible name via `aria-label` or be marked decorative explicitly

### Requirement: CI gates marketing package test and production build

The continuous-integration check job for `docs/foundation` and pull requests SHALL run the documented marketing website test command and production build command after installing workspace dependencies, and SHALL fail the job when either command exits non-zero. CI SHALL NOT publish or deploy the marketing build. (DW-024; ADR-028, ADR-029)

#### Scenario: Website test runs in CI

- **WHEN** the CI check job runs on a pull request or a push to `docs/foundation`
- **THEN** it executes the marketing package test script and fails the job if that script exits non-zero

#### Scenario: Website production build runs in CI

- **WHEN** the CI check job runs on a pull request or a push to `docs/foundation`
- **THEN** it executes the marketing package production build and fails the job if that build exits non-zero

#### Scenario: CI does not publish the marketing site

- **WHEN** the CI workflow definition is inspected for publish or deploy actions targeting the marketing package
- **THEN** none are present (publication remains an owner action per free-host documentation)

### Requirement: Social preview metadata matches accurate landing claims

The marketing document head SHALL include Open Graph and Twitter Card meta tags whose title and description stay consistent with the document title and existing meta description (local-first, multi-agent, no free-forever provider promise), and SHALL NOT introduce third-party analytics or social SDKs. (DW-001, DW-003, DW-024; ADR-035)

#### Scenario: Open Graph title and description are present

- **WHEN** the marketing `index.html` head is inspected
- **THEN** it includes `og:title` and `og:description` meta properties whose values contain "DevWeft" and do not claim guaranteed free forever provider access

#### Scenario: Twitter Card tags are present without external scripts

- **WHEN** the marketing `index.html` head and scripts are inspected
- **THEN** it includes a `twitter:card` meta name and matching title/description content, and no third-party social or analytics script tags are present

#### Scenario: Social tags stay aligned with the page description

- **WHEN** `og:description` and the existing `meta name="description"` content are compared
- **THEN** they are identical (single source of truth for the short claim)
