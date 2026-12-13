# Spec Delta: brand-design-system

## Purpose

The supplied DevWeft brand (DESIGN.md v1.0, brand-guide.html, the original logo PNG) adopted as the single design system: one shared token source for website, Web UI and TUI, honest derivative logo assets, and WCAG 2.2 AA contrast commitments every surface inherits.

## ADDED Requirements

### Requirement: One canonical shared token source

The repository SHALL hold the brand design tokens in exactly one canonical machine-readable source (JSON) covering brand primitives, dark and light semantic theme roles, semantic status colours, spacing, radius and motion; every surface's shipped CSS variables, contrast table and TUI palette SHALL be generated from, or mechanically checked against, that source, and no brand or semantic colour SHALL be defined privately by a single surface. (DW-001, DW-003; ADR-019, ADR-020, ADR-029, ADR-036)

#### Scenario: A token edit propagates or fails the build

- **WHEN** a hex value in the canonical source is changed without updating a surface projection
- **THEN** that surface's parity/drift check fails deterministically and the change cannot ship silently

#### Scenario: No private competing palette remains

- **WHEN** website, Web UI and TUI sources are scanned for brand or status hex values outside the projections of the canonical source
- **THEN** none are found other than the projections themselves and documented decorative composites

### Requirement: Supplied brand palette is adopted verbatim

The canonical source SHALL carry the supplied primitives Midnight `#0B1026`, Electric `#2563EB`, Cyan `#22D3EE`, Teal `#14B8A6`, Violet `#8B5CF6` and Frost `#F5F8FF`, the supplied dark theme (canvas `#090E1C`, surface `#111A2C`, raised `#18243B`, text `#F1F5FF`) and light theme (canvas `#F5F7FC`, surface `#FFFFFF`, raised `#EAF0FA`, text `#101B30`) roles, and the supplied 4px-base spacing scale, 6/10/16px radius steps and 0–650ms motion tokens. (DW-001, DW-003; ADR-036, MASTER MM-12)

#### Scenario: Canonical source lists the supplied values

- **WHEN** the canonical token source is read
- **THEN** it contains all six brand primitives, both theme role tables, the spacing scale, radius steps and motion tokens with the supplied hex/measurement values

#### Scenario: Accents stay in their reserved roles

- **WHEN** accent usage across surfaces is sampled
- **THEN** Electric is primary action, Cyan is active-connection/emphasis, Violet is AI/architecture accent, and gradients appear only in marketing artwork or a single hero emphasis, never for body text or data

### Requirement: Semantic status colours are one shared mapping

Status colour SHALL come from the single supplied mapping (running, ready, verified/done, review-required, waiting/blocked/quota, failed, idle/archived, unknown/stale) and SHALL always be paired with a symbol and a text label. (DW-003, DW-024; ADR-019, ADR-020, ADR-041)

#### Scenario: Session/task/provider state axes stay distinct

- **WHEN** a task is ready for review while its worker process has exited
- **THEN** the task-lifecycle state and the process state are shown as separate facts and neither is inferred from the other

#### Scenario: Unknown telemetry is not reported healthy

- **WHEN** provider or worker telemetry is unavailable or stale
- **THEN** the surface shows the unknown/stale status with its source or age, and does not show a healthy/ready state

#### Scenario: State is never colour alone

- **WHEN** any status is rendered in website, Web UI or TUI
- **THEN** a symbol and a text label accompany the colour, and the meaning survives grayscale rendering

### Requirement: WCAG 2.2 AA contrast commitments

Every text pair in the shared palette SHALL meet WCAG 2.2 AA — at least 4.5:1 for normal text and 3:1 for large text and relevant non-text UI boundaries — in both dark and light themes, verified by an automated contrast check over the shipped token table, including status tints after any mixing with their surface; visible focus and full keyboard operation SHALL be preserved in both themes. (DW-003, DW-021; ADR-019, ADR-041)

#### Scenario: Token pairs meet AA in both themes

- **WHEN** the automated contrast check runs over the canonical dark and light tables
- **THEN** every normal-text pair reports at least 4.5:1 and every large-text/UI-boundary pair at least 3:1

#### Scenario: A weakening token edit fails the check

- **WHEN** a token value is edited so that any checked pair falls below its AA ratio
- **THEN** the contrast check fails and names the offending pair

#### Scenario: Mixed status tint still passes

- **WHEN** a status tint background is produced by mixing the status colour with its surface
- **THEN** text on that tint is re-checked in the automated check and meets its AA ratio

### Requirement: Original logo PNG stays untouched

The supplied expressive logo PNG SHALL be preserved byte-for-byte (its SHA-256 recorded in evidence), SHALL be used only on light neutral surfaces at hero/about/splash sizes, and SHALL NOT be recoloured, given additional glow, stretched, placed on noisy imagery, reduced to a favicon, or presented as an editable SVG. (DW-001; ADR-028, MASTER MM-12)

#### Scenario: PNG integrity is verifiable

- **WHEN** the recorded SHA-256 of the original PNG is recomputed after any brand-asset change
- **THEN** the digest is unchanged and the file remains the supplied 1254×1254 transparent artwork

#### Scenario: Dark surfaces do not carry the dark wordmark

- **WHEN** a dark surface needs the brand mark before a light wordmark derivative exists
- **THEN** it uses a text wordmark or the PNG inside a light inset, never the dark-wordmarked PNG directly on the dark background

### Requirement: Honest derivative logo assets

Derivative brand assets SHALL be newly drawn simplified artwork derived from the woven-D concept — never an automatic trace of the PNG's glow strokes — comprising a simplified emblem, a light/white wordmark for dark surfaces, a horizontal lockup, app-icon exports at 16/24/32/48/64/128/256/512px, and one-colour dark/light monochrome variants. (DW-001, DW-003; ADR-020, ADR-028)

#### Scenario: Derivatives are legible at small sizes

- **WHEN** the monochrome and app-icon derivatives are rendered at 16px on light and dark surfaces, in grayscale and at high contrast
- **THEN** the mark remains identifiable, does not collapse into the background, and keeps at least 25% of emblem height clear space

#### Scenario: No derivative claims traced-SVG provenance

- **WHEN** derivative asset documentation is read
- **THEN** each derivative is described as simplified original artwork, and no asset claims to be an editable vector tracing of the supplied PNG

#### Scenario: Terminal wordmark needs no image

- **WHEN** the TUI header renders the brand
- **THEN** it shows the text wordmark `DevWeft` (with at most a compact ASCII emblem) and requires no image file or custom icon font

### Requirement: No font CDN and no new dependency by adoption

Adopting the token source SHALL NOT add any npm dependency, external font or analytics request, or telemetry; font stacks SHALL name the supplied families with the already-approved fallbacks (Inter/system-ui and ui-monospace today), and self-hosting any font SHALL require a separate licence-reviewed change. (DW-001, DW-021; ADR-028, ADR-035)

#### Scenario: Build makes no font or analytics request

- **WHEN** website and Web UI sources and production builds are scanned for `fonts.googleapis.com`, `fonts.gstatic.com` and analytics hosts
- **THEN** none are present, matching the pre-change baseline

#### Scenario: Token adoption adds no dependency

- **WHEN** package manifests before and after adoption are compared
- **THEN** no dependency has been added, removed or upgraded by this change
