# Spec Delta

## ADDED Requirements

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
