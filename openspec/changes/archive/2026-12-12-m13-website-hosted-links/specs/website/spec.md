# Spec Delta

## MODIFIED Requirements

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
