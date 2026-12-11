# recipes Specification

## Purpose
Give newcomers a working setup in one step: bundled starter recipes (free-student, offline-private, omniroute-gateway, magpie-gateway, subscription-power-user) produce a plan of every config, role and overlay change, using endpoints discovery found on this machine, and apply writes it only after review, with overlay entries written only under the user's explicit confirmation (ADR-041 decisions 3 and 4; PRD DW-005, DW-007).

## Requirements

### Requirement: Starter recipes ship as validated versioned JSON
DevWeft SHALL ship five bundled recipes (`free-student`, `offline-private`, `omniroute-gateway`, `magpie-gateway`, `subscription-power-user`) as JSON under `packages/devweft/recipes/`, each validating against the recipe schema with an `evidenceDate` and per-entry evidence. (ADR-041 decision 4; DW-005, DW-021)

#### Scenario: Bundled recipes load and list
- **WHEN** a user lists recipes
- **THEN** all five bundled recipes appear with id, name, tagline, audience, costClass and evidenceDate

#### Scenario: Unknown keys are refused at load and import
- **WHEN** a recipe JSON carries an unknown key at any level, an unknown audience or costClass, or an entry without evidence
- **THEN** validation fails naming the issue and no recipe becomes available

### Requirement: Free claims in recipes are evidence-bound
A recipe entry SHALL set `claimedFree: true` only where its cited public primary source states the model or tier is free, recording `evidence`, `evidenceUrl` and the recipe `evidenceDate`; otherwise it SHALL be `false`. (ADR-041 decision 4; ADR-021; DW-023)

#### Scenario: Claimed-free entry cites its source
- **WHEN** an entry sets `claimedFree: true`
- **THEN** it carries non-empty evidence text and a public evidence URL recorded with the recipe evidence date

#### Scenario: Unverifiable free claim falls back to unknown cost
- **WHEN** a recipe is applied and an entry's free claim has no stated zero cost or a non-free access class
- **THEN** the entry is written with unknown cost, never zero, and the model appears in the plan `unverifiedFree` list

### Requirement: Recipe plan is a pure dry run against this machine
Planning SHALL compute config, roles and overlay changes against the effective configuration, list every missing requirement with a fix, and list unverified free claims, without writing anything. (ADR-041 decision 4; DW-005)

#### Scenario: Plan names changes, missing items and unverified free models
- **WHEN** a recipe is planned on a machine lacking one requirement
- **THEN** the plan lists each config/roles/overlay change, the missing item with its fix, and any unverified free model, and writes nothing

#### Scenario: Planning the same recipe twice is identical
- **WHEN** the same recipe is planned twice against unchanged machine state
- **THEN** both plans name the same changes, missing items and unverified free models

#### Scenario: Gateway endpoint comes from discovery, not a recipe port (Correction 1)
- **WHEN** a recipe names a gateway requirement and the cached discovery report shows that gateway reachable (including auth-required)
- **THEN** the plan carries the discovered loopback URL as the `gatewayBaseUrl` change, the requirement is not missing, and an auth-required gateway adds a `needs a key: devweft key add <id>` hint

#### Scenario: Unreachable discovered gateway keeps the recipe default (Correction 1)
- **WHEN** discovery has no reachable endpoint for a recipe's gateway or local server
- **THEN** the plan falls back to the recipe's configured default URL and the requirement stays in `missing` with its fix

### Requirement: Recipe apply requires a live plan and confirms overlay separately
Apply SHALL require a `planId` issued by plan within 10 minutes, SHALL write config and roles through the validated setters, and SHALL write overlay entries only when `confirmOverlay` is true. (ADR-041 decisions 3–4; ADR-031; ADR-017)

#### Scenario: Apply writes exactly the planned changes
- **WHEN** a live plan is applied
- **THEN** config and roles equal the planned values and overlay entries are written only under the overlay confirmation

#### Scenario: Expired or unknown plan is refused
- **WHEN** apply carries an expired or unknown `planId`
- **THEN** the apply is refused and nothing is written

#### Scenario: Recipe cannot confirm overlay on the user's behalf
- **WHEN** a plan is applied without overlay confirmation
- **THEN** no overlay entry is written, while the planned overlay changes remain named in the result

#### Scenario: Recipe overlay entries carry the confirming principal and apply time (Correction 1)
- **WHEN** a plan is applied with `confirmOverlay: true`
- **THEN** each stored overlay entry records `reviewedBy` as the confirming principal, `reviewedAt` as the apply-time controller clock (never an epoch placeholder), and the recipe id in its evidence text

#### Scenario: Refused overlay confirmation writes no overlay entry (Correction 1)
- **WHEN** a plan is applied without `confirmOverlay === true`
- **THEN** config and roles are written but the reviewed overlay file is untouched

### Requirement: Recipes import and export without secrets
Import SHALL accept a recipe only after full schema validation; export SHALL write the current effective config, roles and overlay entries as a recipe containing no secret, token or credential value. (ADR-041 decision 4; ADR-031; DW-005)

#### Scenario: Imported recipe becomes plannable
- **WHEN** a valid recipe JSON file is imported
- **THEN** its summary is returned and the recipe can be planned and applied in the same controller session

#### Scenario: Export contains no secrets
- **WHEN** the current setup is exported
- **THEN** the file contains config, roles and overlay entries and no token, secret or credential value
