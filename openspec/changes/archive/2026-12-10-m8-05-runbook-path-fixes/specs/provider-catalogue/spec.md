# provider-catalogue Specification

## MODIFIED Requirements

### Requirement: Three-layer catalogue
The system SHALL maintain a read-only `catalogue_snapshot` table populated from a models.dev-shaped snapshot (bundled per release or loaded from the owner-supplied file under the user config root; this change bundles no third-party data), a live listing via a `LiveListing` port (`candidate.listed`), and a reviewed `overlay` table from the M1-14 loader only, plus the startup-loaded reviewed overlay file as the fourth evidence input the controller rebuild reads (gaps only, stored evidence wins); it SHALL never write the overlay file (ADR-021, ADR-038; DW-005, DW-006).

#### Scenario: Snapshot bundled with release
- **WHEN** a new DevWeft release is built
- **THEN** the snapshot is regenerated from the current `models.dev` API and stored in `catalogue_snapshot` for that release

#### Scenario: Snapshot loaded from the owner-supplied file
- **WHEN** the owner supplies a models.dev-shaped JSON file under the user config root and the catalogue loads it
- **THEN** `catalogue_snapshot` holds one row per provider/model with its entry JSON and `snapshot_at` timestamp

#### Scenario: Only listed models can be chosen
- **WHEN** a model is absent from the live listing
- **THEN** eligibility reports `not-listed` (see `provider-eligibility`)

#### Scenario: Until the overlay is verified only local and explicitly approved models are eligible
- **WHEN** no verified upstream overlay entry exists for a provider
- **THEN** only `local` models and models with a human-reviewed local overlay entry are eligible

#### Scenario: Startup rebuild reads reviewed file evidence when stored layers are empty
- **WHEN** `devweft serve` starts with no stored snapshot or overlay rows AND the owner-only reviewed file lists an `allowedRunners` runner
- **THEN** the rebuilt candidate carries the file's access, price, limit and tool-call evidence, and no `catalogue refresh` is needed for the documented owner path
