## ADDED Requirements

### Requirement: Paginated vault and task API consumers unwrap rows safely (DW-003, DW-024; ADR-019)
Web UI views consuming paginated `PageResult` endpoints SHALL read `.rows` and SHALL NOT call array methods on the envelope object.

#### Scenario: Providers view opens with zero or more vault keys
- **WHEN** `GET /v1/vault/keys` returns `{ rows: [], total: 0 }` and the user opens Providers
- **THEN** no `TypeError` is thrown and both detected and registered provider sections render

#### Scenario: Add/Edit provider and agent dialogs read vault key rows
- **WHEN** the user opens the Add provider or Add agent dialog with a paginated vault key response
- **THEN** `vaultKeys` receives an array of key rows and the dialog renders without throwing

#### Scenario: Projects list reads paginated task rows
- **WHEN** `GET /v1/tasks` returns `{ rows: [...], total: N }`
- **THEN** the Projects view shows the accurate task counts without throwing

### Requirement: Web package is typechecked by the workspace gate (DW-022; ADR-016, ADR-019)
`scripts/typecheck.ts` SHALL typecheck both the root tsconfig and `packages/web/tsconfig.json`, failing non-zero on any type error in either.

#### Scenario: Type error in packages/web fails typecheck
- **WHEN** `node scripts/typecheck.ts` runs against a workspace with a `PageResult` mismatch in `packages/web`
- **THEN** the command exits non-zero and names the offending file and line

### Requirement: Discovery device readings are populated before first scan (DW-016; ADR-023)
`devweft serve` SHALL refresh the host device probe before caching the initial discovery report so `/v1/setup/discovery` does not serve placeholder zeros.

#### Scenario: Fresh Windows serve reports real CPU and RAM in discovery
- **WHEN** `devweft serve` boots on a fresh home and a client requests `GET /v1/setup/discovery`
- **THEN** `device.cpuCores` and `device.memoryGb` match the host's measured values (non-zero)

### Requirement: Windows discovery resolves runnable shims without DEP0190 (DW-002; ADR-023)
On Windows, agent binary lookup SHALL prefer `PATHEXT` runnable shims (`.exe`/`.cmd`) over extensionless POSIX shims, and `createOpenCodeListing` SHALL NOT pass an args array with `shell: true`.

#### Scenario: OpenCode listing emits no DEP0190 warning
- **WHEN** `createOpenCodeListing` runs on Windows
- **THEN** it completes without emitting Node `DEP0190` deprecation warnings

### Requirement: Vite dev config supports controller API proxying (DW-003; ADR-019)
`packages/web/vite.config.ts` SHALL proxy `/v1` requests to `DEVWEFT_CONTROLLER_URL` when set during local development without affecting production builds.

#### Scenario: Dev server forwards `/v1/version` to configured controller
- **WHEN** `DEVWEFT_CONTROLLER_URL` is set and Vite runs in dev mode
- **THEN** `/v1/*` requests proxy to that loopback controller URL
