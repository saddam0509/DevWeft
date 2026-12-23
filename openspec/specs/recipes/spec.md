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
Apply SHALL require a `planId` issued by plan within 10 minutes, SHALL write config and roles through the validated setters, and SHALL write overlay entries and merge their `provider/model` keys into `allowedRunners` only when `confirmOverlay` is true. (ADR-041 decisions 3–4; ADR-031; ADR-017)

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
- **THEN** config and roles are written, `allowedRunners` is not expanded with unconfirmed overlay keys, and the reviewed overlay file is untouched

#### Scenario: Confirmed overlay writes runner keys into allowedRunners
- **WHEN** a plan with overlay entries is applied with `confirmOverlay: true`
- **THEN** each overlay entry's `provider/model` key is added to `allowedRunners` in `config.json` via the validated config setter without removing existing entries

### Requirement: Recipes import and export without secrets
Import SHALL accept a recipe only after full schema validation; export SHALL write the current effective config, roles and overlay entries as a recipe containing no secret, token or credential value. (ADR-041 decision 4; ADR-031; DW-005)

#### Scenario: Imported recipe becomes plannable
- **WHEN** a valid recipe JSON file is imported
- **THEN** its summary is returned and the recipe can be planned and applied in the same controller session

#### Scenario: Export contains no secrets
- **WHEN** the current setup is exported
- **THEN** the file contains config, roles and overlay entries and no token, secret or credential value

### Requirement: Serve reloads config and overlay on recipe apply
The running `devweft serve` handler SHALL reload configuration and reviewed overlay state, rebuild its controller with updated candidates, and log an info message after `recipe apply` succeeds, so newly applied runners become schedulable without restarting `serve`. (ADR-017, ADR-041; DW-005)

#### Scenario: Serve reloads config and overlay after confirmed apply
- **WHEN** `devweft recipe apply <id> --confirm-overlay` succeeds against a running `devweft serve`
- **THEN** `serve` reloads config and overlay, rebuilds the controller, and logs `config and overlay reloaded after recipe apply; new candidates available`

#### Scenario: Invalid allowedRunners update is refused cleanly
- **WHEN** updating `allowedRunners` fails config validation during recipe apply
- **THEN** `serve` returns HTTP 400 `bad-request` and does not rebuild the controller with invalid config

### Requirement: Overlay entries join model candidates without a snapshot
`mergeOverlayCandidates` SHALL include every reviewed overlay entry as a listed candidate carrying its owner-reviewed evidence even when its `provider/model` key is not in `allowedRunners`, so `devweft model list` surfaces it without a catalogue snapshot while `eligible()` still reports `not-listed` until listed in `allowedRunners`. (ADR-021, ADR-041; DW-005)

#### Scenario: Unlisted overlay entry appears in candidate list as not-listed
- **WHEN** a reviewed overlay entry exists whose `provider/model` key is absent from `allowedRunners`
- **THEN** `mergeOverlayCandidates` returns it as a listed candidate and `eligible()` refuses it with `not-listed`

### Requirement: Recipe apply reads the current config file

Recipe apply SHALL compute the `allowedRunners` union from the config file as it is on disk at apply time, not from the running controller's earlier in-memory copy. (ADR-017; R-V05)

#### Scenario: Config edited outside the controller

- **WHEN** `allowedRunners` was removed with `devweft config unset` after `serve` started, and `recipe apply <id> --confirm-overlay` runs
- **THEN** the config file's `allowedRunners` contains the recipe's overlay runner keys

### Requirement: Recipe overlay entries carry the attestation stamp

When `recipe apply --confirm-overlay` writes an overlay entry for a provider registered with a base URL, it SHALL stamp the entry with that provider's current origin and update the provider row's stamp, as the overlay write route does, so the candidates join never drops it as stale.

#### Scenario: Registered provider

- **WHEN** provider `ollama` is registered at `http://127.0.0.1:11434/v1` and a recipe overlay entry for it is confirmed
- **THEN** the entry's `attestedOrigin` is `http://127.0.0.1:11434` and the provider row carries the same stamp

### Requirement: Recipes pick a discovered, evidence-bound runner
A recipe MAY carry evidence-bound `runnerCandidates`; planning SHALL add, as an overlay change, the first candidate listed by an installed required agent in the discovery report, or SHALL name a missing item of kind `runner` with a fix. (ADR-041; ADR-021; DW-005; DW-016; DW-023)

#### Scenario: First discovered candidate becomes the runner
- **WHEN** a recipe lists candidates A then B and discovery shows the required agent installed with models listing B and A
- **THEN** the plan contains exactly one runner overlay change, for A, and no `runner` missing item

#### Scenario: No candidate is listed
- **WHEN** discovery lists none of the recipe's runner candidates (or the agent is not installed)
- **THEN** the plan contains no runner overlay change and names a missing item of kind `runner` with a fix

#### Scenario: Confirmed apply makes the runner eligible
- **WHEN** the plan is applied with `confirmOverlay: true`
- **THEN** the chosen candidate's key is in `allowedRunners` and the doctor runner check is ok

#### Scenario: Unconfirmed apply writes no runner
- **WHEN** the plan is applied without overlay confirmation
- **THEN** `allowedRunners` is unchanged and the runner change stays named in the result

#### Scenario: Candidate without public free evidence is refused at validation
- **WHEN** a runner candidate sets `claimedFree: true` without evidence text and a public evidence URL
- **THEN** recipe validation reports an issue and the recipe does not load
