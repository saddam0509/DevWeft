# setup-discovery Specification

## ADDED Requirements

### Requirement: Registered custom endpoints are probed only on explicit test

A registered provider's stored base URL SHALL be contacted only by the explicit `POST /v1/providers/:id/test` route (one minimal list-models call, 10 s timeout); background discovery SHALL remain loopback-only and SHALL never probe a custom endpoint. (UF-07; DW-005, DW-022; ADR-041, ADR-021)

#### Scenario: Explicit test resolves the registered endpoint

- **WHEN** a human tests a registered custom provider through the existing test route
- **THEN** exactly one minimal call is made to its stored base URL and the result shape is unchanged

#### Scenario: Discovery scan never contacts a custom endpoint

- **WHEN** a discovery refresh runs with a non-loopback custom provider registered
- **THEN** no request is issued to that endpoint and the report is unchanged in every other section

### Requirement: Custom endpoints face a strict outbound probe policy

Probing a `custom`/`known` endpoint SHALL use HTTPS only (`http` only for explicitly `kind=local` loopback); after DNS the probe SHALL refuse link-local, metadata (`169.254.169.254`), private and loopback addresses (except `local`) and pin the resolved IP, follow no redirects, and make no `PROVIDER_ENV_VARS` fallback for custom ids. Custom ids SHALL NOT collide with catalogue ids. (UF-07; DW-005; ADR-041)

#### Scenario: Private-address endpoint is refused

- **WHEN** a custom provider's hostname resolves to `169.254.169.254` or a private range
- **THEN** the test returns `ok: false` naming the refused address class, and no connection is attempted

#### Scenario: Redirect is not followed

- **WHEN** a custom endpoint answers with a 3xx redirect
- **THEN** the result is `ok: false` naming the redirect, and no second request is issued

#### Scenario: Custom id colliding with a catalogue id is rejected

- **WHEN** a human creates a custom provider whose id matches a catalogue provider id
- **THEN** creation is refused `409` naming the collision, and no record is stored

#### Scenario: Local kind permits loopback http

- **WHEN** a `kind=local` provider with a loopback `http` base URL is tested
- **THEN** exactly one minimal call is made over the existing loopback probe

#### Scenario: Production wiring gains a new outbound probe

- **WHEN** the controller wires its connection tester in production
- **THEN** `createLoopbackHttpProbe()` (serve.ts:3249) still serves loopback and `local` kinds, and a new outbound probe behind the same seam serves `custom`/`known` kinds under this policy

### Requirement: Discovered agents seed manageable records

On first start after registration exists, each installed discovered agent (OpenCode, Claude Code, Codex) SHALL seed one agent record (`kind=discovered`); seeding is idempotent, never overwrites an edited record, and discovered records accept enable/disable only. (UF-08; DW-005; ADR-041, ADR-042)

#### Scenario: Installed agents are seeded once

- **WHEN** the controller starts with discovery reporting OpenCode installed
- **THEN** one enabled `discovered` record exists for it, and a restart creates no duplicate

#### Scenario: Discovered record refuses deletion

- **WHEN** a scoped client deletes a `discovered` agent record
- **THEN** the API refuses it naming discovery as the manager, and the record stays
