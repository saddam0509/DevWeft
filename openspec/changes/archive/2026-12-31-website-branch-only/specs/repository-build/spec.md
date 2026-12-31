## MODIFIED Requirements

### Requirement: Core tests run on Node 24 with no installed packages
The repository SHALL run the `packages/devweft` core unit tests (`packages/devweft/src/**/*.test.ts`, plus `scripts/*.test.ts`) with no package installation step on Node 24 or later, by running TypeScript sources directly with `node --test`; workspace package tests (`packages/web`, Ink/React surfaces in `packages/devweft`) SHALL require `npm ci` first. (ADR-016; ADR-029; ADR-039; DW-022)

#### Scenario: Fresh clone runs the tests
- **WHEN** a contributor runs a `packages/devweft` core unit test directly with `node --test` in a fresh clone on Node 24 without `npm install`
- **THEN** the core `*.test.ts` files run and the command exits 0 when all pass, with no installed packages required

#### Scenario: Bare workspace tests skip dependency-backed tests
- **WHEN** a contributor runs `npm test` or `npm run check` in a fresh clone on Node 24 without `npm install`
- **THEN** the core unit tests run, and dependency-backed workspace tests (web, Ink/React) skip with a clear message naming the missing install, rather than claiming a full workspace pass

#### Scenario: Installed workspace runs the full suite
- **WHEN** a contributor runs `npm ci` and then `npm test` on Node 24
- **THEN** every `*.test.ts` file in the workspace runs, including the web and Ink/React-backed tests
