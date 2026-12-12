# repository-build Specification Delta

## RENAMED Requirements

- FROM: `### Requirement: Tests run on Node 24 with no installed packages`
- TO: `### Requirement: Core tests run on Node 24 with no installed packages`
- FROM: `### Requirement: Typecheck runs without breaking install-free tests`
- TO: `### Requirement: Typecheck runs without breaking install-free core tests`

## MODIFIED Requirements

### Requirement: Core tests run on Node 24 with no installed packages
The repository SHALL run the `packages/devweft` core unit tests (`packages/devweft/src/**/*.test.ts`, plus `scripts/*.test.ts`) with no package installation step on Node 24 or later, by running TypeScript sources directly with `node --test`; workspace package tests (`packages/web`, `packages/website`, Ink/React surfaces in `packages/devweft`) SHALL require `npm ci` first. (ADR-016; ADR-029; ADR-039; DW-022)

#### Scenario: Fresh clone runs the tests
- **WHEN** a contributor runs a `packages/devweft` core unit test directly with `node --test` in a fresh clone on Node 24 without `npm install`
- **THEN** the core `*.test.ts` files run and the command exits 0 when all pass, with no installed packages required

#### Scenario: Bare workspace tests skip dependency-backed tests
- **WHEN** a contributor runs `npm test` or `npm run check` in a fresh clone on Node 24 without `npm install`
- **THEN** the core unit tests run, and dependency-backed workspace tests (web, website, Ink/React) skip with a clear message naming the missing install, rather than claiming a full workspace pass

#### Scenario: Installed workspace runs the full suite
- **WHEN** a contributor runs `npm ci` and then `npm test` on Node 24
- **THEN** every `*.test.ts` file in the workspace runs, including the web, website and Ink/React-backed tests

### Requirement: Typecheck runs without breaking install-free core tests

`npm run typecheck` SHALL run `tsc --noEmit` over `packages/devweft/src` when TypeScript is installed and SHALL exit 0 with a clear skip message when it is not; the `packages/devweft` core tests run by `npm test` and `npm run check` SHALL NOT require installed packages, while workspace package tests require `npm ci`. (ADR-016; ADR-028; ADR-039; DW-022)

#### Scenario: Typecheck passes when TypeScript is installed and sources are clean

- **WHEN** TypeScript is installed in the workspace and `npm run typecheck` runs over clean sources
- **THEN** `tsc --noEmit` exits 0

#### Scenario: Typecheck is skipped cleanly when TypeScript is absent

- **WHEN** TypeScript is not installed and `npm run typecheck` runs
- **THEN** it prints a skip message naming the missing install step and exits 0

#### Scenario: Tests still run with no installed packages

- **WHEN** a contributor runs a `packages/devweft` core unit test directly with `node --test` in a fresh clone on Node 24 without `npm install`
- **THEN** the core `*.test.ts` files run and the command exits 0 when all pass

### Requirement: CI runs the gates on every change

CI SHALL run on `pull_request` and on `push` to `docs/foundation` with Node 24: `npm ci`, then `npm run check`, the licence check, a secret scan with no secret values in its output, and `openspec validate --all --strict` pinned to OpenSpec 1.16.1; the web and website build and test steps SHALL run only after that `npm ci` install. (ADR-016; ADR-028; ADR-029; ADR-036; DW-022)

#### Scenario: A pull request runs the required gates

- **WHEN** a pull request is opened against the repository
- **THEN** CI checks out the revision, installs with `npm ci` on Node 24, and runs `npm run check`, the web and website test/build steps, licence check, secret scan and strict spec validation

#### Scenario: A secret in the delta fails the secret scan without printing it

- **WHEN** a committed file contains a token matching a secret pattern and the secret scan runs
- **THEN** the scan exits non-zero, naming the file, line and rule, and never prints the matched value

#### Scenario: Typecheck is reported while the baseline is non-zero

- **WHEN** the typecheck baseline is non-zero and CI runs
- **THEN** typecheck runs as a non-blocking job that reports its errors without failing the required gates

#### Scenario: Spec validation uses the pinned OpenSpec version

- **WHEN** CI runs `openspec validate --all --strict`
- **THEN** the OpenSpec version is exactly 1.16.1

### Requirement: Lint runs as a CI gate

`npm run lint` SHALL run oxlint with its default correctness rules over `packages/*/src` and `scripts`, exit non-zero on any finding, and run in the CI `check` job on every pull request; the `packages/devweft` core tests run by `npm test` and `npm run check` SHALL NOT require it or any installed packages. (ADR-016; ADR-028; DW-022)

#### Scenario: Clean sources lint clean

- **WHEN** `npm run lint` runs over the committed sources in CI after `npm run check`
- **THEN** it exits 0 and the CI check job passes

#### Scenario: A correctness finding fails the gate

- **WHEN** a committed file under `packages/*/src` or `scripts` contains a correctness finding and `npm run lint` runs
- **THEN** it exits non-zero naming the file, line and rule, and the CI check job fails

#### Scenario: Tests stay install-free

- **WHEN** a contributor runs a `packages/devweft` core unit test directly with `node --test`, or `npm run check`, in a fresh clone on Node 24 without `npm install`
- **THEN** the core `*.test.ts` files run and the command exits 0 when all pass, without invoking oxlint or any installed package
