# demo-workspace Specification

## Purpose
Developer tooling that fills a separate demo DEVWEFT_HOME with realistic, deterministic projects, tasks, events and accounts through the real APIs, so the Web UI and TUI can be judged with populated data without touching the owner's real home.

## Requirements

### Requirement: Deterministic offline demo-home seeding

The system SHALL provide `scripts/demo/seed.ts` (`node scripts/demo/seed.ts --home <dir> [--force] [--seed <n>]`) that fills a separate demo `DEVWEFT_HOME` — platform roots resolved from `--home`, never the owner's real home — in under 30 s with no network, no model calls and no credentials, producing the same ids, timestamps and counts for the same seed. (DW-003, DW-024; ADR-017, ADR-032, ADR-036; UF-11)

#### Scenario: A seed run populates a fresh home

- **WHEN** the seeder runs against an absent or empty `--home` directory
- **THEN** it exits 0 and the home holds a store database, three registered projects, about 40 tasks across every status family, synced knowledge indexes and provider accounts, with event timestamps spread over roughly 12 hours

#### Scenario: Re-seeding is deterministic

- **WHEN** the seeder runs twice with the same `--seed` (the second with `--force`)
- **THEN** task ids, per-status counts and event timestamps are identical to the first run

### Requirement: Refusal protects non-empty and live homes

A non-empty `--home` SHALL be refused before anything is written unless `--force` is given; a relative `--home` and the live platform home SHALL always be refused. (DW-003, DW-024; ADR-032; UF-11)

#### Scenario: Non-empty home without --force is refused

- **WHEN** the seeder runs against a home that already contains files and `--force` is absent
- **THEN** it exits non-zero, prints the refusal, and the home's contents are byte-for-byte unchanged

#### Scenario: The owner's live home is refused even with --force

- **WHEN** `--home` resolves to the platform data home of the current user
- **THEN** the seeder refuses regardless of `--force`

### Requirement: Seeding writes only through public paths

Every seeded row and artefact SHALL be produced through the public ports the tests use — `Platform` roots, `Store`, `createController` lifecycle methods, `createEvidenceStore`, `KnowledgeIndex.sync` and the `accounts` helpers — never hand-written database rows, direct SQL, or status jumps past the declared lifecycle edges. (DW-003, DW-024; ADR-017, ADR-021, ADR-025, ADR-029; UF-11)

#### Scenario: Statuses follow legal transitions

- **WHEN** the seeded tasks are listed after a run
- **THEN** each task's outcome is reachable from `draft` by declared edges with matching transition, review and evidence events, and integrated tasks name a real merge commit SHA recorded from the demo repository

#### Scenario: Knowledge entries come from the real index

- **WHEN** knowledge search runs against the seeded home for a demo project
- **THEN** it returns documents synced from the demo repository (README, docs, openspec tasks), with no entries from another project

### Requirement: Seeded live work survives serve reconciliation

Tasks left `leased` or `running` SHALL carry pid-less attempt rows and leases that the startup reconciliation classifies as ambiguous and leaves in place, so the seeded state is still visible after `devweft serve` starts. (DW-003, DW-024; ADR-017; UF-11)

#### Scenario: Running tasks are not swept away on restart

- **WHEN** `devweft serve` starts against the seeded home
- **THEN** the seeded `leased`/`running` tasks keep their status and leases, and no `attempt-interrupted` event is recorded for them

### Requirement: Demo content is fake and self-contained

Seeded projects SHALL be real local git repositories under the demo home with ordinary fake content; seeded providers and workers SHALL be fake identities with no keys, following free-only eligibility for any leased work. (DW-003, DW-024; ADR-021, ADR-032; UF-11)

#### Scenario: Provider states cover the page states

- **WHEN** provider accounts are listed from the seeded home
- **THEN** active (signed-in), quota-limited (finite pause), standby (expired pause) and disabled (signed-out) accounts are all present, and none carries credential material

### Requirement: Demo tasks have one real branch and checkout
Each demo task SHALL use the branch `task/<id>-<slug>` in the recorded task, the demo repository and its checkout under `<data>/checkouts`, so diff and integrate act on real commits. (DW-024; ADR-022)

#### Scenario: Completed demo task
- **WHEN** the demo is seeded
- **THEN** a completed task's diff is non-empty
