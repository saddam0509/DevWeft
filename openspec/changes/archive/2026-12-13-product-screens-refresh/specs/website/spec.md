## MODIFIED Requirements

### Requirement: Verified product screenshot gallery

The marketing package SHALL ship at least six verified dark product screenshots under its public product assets directory, each captured from the current Control Center build on seeded local data (not invented or third-party stock), with captions that honestly describe what each image shows, and SHALL reference them from explainer pages via a single assets module so the production build includes every listed file. (DW-001, DW-024; ADR-028, ADR-029)

#### Scenario: Gallery inventory meets minimum count

- **WHEN** the marketing package public product directory is listed
- **THEN** it contains at least six `.png` files whose basenames match entries in the assets module

#### Scenario: Assets module paths resolve in the production build

- **WHEN** the website production build completes
- **THEN** every path declared in the product assets module exists under the build output product directory

#### Scenario: Missing evidence file fails the test suite

- **WHEN** a listed product asset path has no corresponding file on disk
- **THEN** the documented website test suite fails before publication prep

#### Scenario: Screenshots come from the current build

- **WHEN** a product screenshot is inspected on an explainer page
- **THEN** it shows the current Control Center UI (flat surfaces, grouped sidebar) rendered from seeded local data, with no token, home path, email, or key visible
