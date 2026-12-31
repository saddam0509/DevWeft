## ADDED Requirements

### Requirement: Website code lives only on the website branch
The marketing site (`site/`) SHALL exist only on the `website` branch, which Cloudflare Pages builds. The product branches `dev` and `main` SHALL carry no `site/` folder, no website scripts and no website CI steps; product docs link to the live site instead. (DW-024; ADR-028)

#### Scenario: Product branch has no website code
- **WHEN** `dev` or `main` is checked out
- **THEN** there is no `site/` folder and no `website:` script in the root `package.json`

## MODIFIED Requirements

### Requirement: CI gates marketing package test and production build

The continuous-integration check job on the `website` branch and its pull requests SHALL run the documented marketing website test command and production build command after installing the site's dependencies, and SHALL fail the job when either command exits non-zero. CI SHALL NOT publish or deploy the marketing build. (DW-024; ADR-028, ADR-029)

#### Scenario: Website test runs in CI

- **WHEN** the CI check job runs on a pull request to `website` or a push to `website`
- **THEN** it executes the marketing package test script and fails the job if that script exits non-zero

#### Scenario: Website production build runs in CI

- **WHEN** the CI check job runs on a pull request to `website` or a push to `website`
- **THEN** it executes the marketing package production build and fails the job if that build exits non-zero

#### Scenario: CI does not publish the marketing site

- **WHEN** the CI workflow definition is inspected for publish or deploy actions targeting the marketing package
- **THEN** none are present (publication remains an owner action per free-host documentation)
