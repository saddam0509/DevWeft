# repository-build Specification

## Purpose
How the repository builds, tests and enforces module boundaries: tests run on Node 24 with no installed packages, and modules import each other only through their port file. (ADR-016; ADR-029; ADR-039; PRD DW-022)

## Requirements

### Requirement: Tests run on Node 24 with no installed packages
The repository SHALL run its whole test suite with `npm test` on Node 24 or later, with no package installation step, by running TypeScript sources directly with `node:test`. (ADR-016; ADR-039; PRD DW-022)

#### Scenario: Fresh clone runs the tests
- **WHEN** a contributor runs `npm test` in a fresh clone on Node 24 without `npm install`
- **THEN** every `*.test.ts` file under `packages/*/src` runs and the command exits 0 when all pass

### Requirement: Modules import each other only through their port file
The repository SHALL reject, in `npm run check`, any import from one module folder of `packages/devweft/src` into another except through that module's `index.ts`, and any bare package import not declared in the importing package's dependencies. (ADR-029; PRD DW-022)

#### Scenario: Deep import across modules is rejected
- **WHEN** a file in `src/store/` imports `../log/redactor.ts`
- **THEN** `npm run check` exits non-zero and names the file and the import

#### Scenario: Port import is accepted
- **WHEN** a file in `src/store/` imports `../log/index.ts`
- **THEN** the boundary check passes for that import

#### Scenario: Undeclared package import is rejected
- **WHEN** a source file imports a bare package name that is not a `node:` built-in and not a declared dependency
- **THEN** `npm run check` exits non-zero and names the file and the package

### Requirement: Typecheck runs without breaking install-free tests

`npm run typecheck` SHALL run `tsc --noEmit` over `packages/devweft/src` when TypeScript is installed and SHALL exit 0 with a clear skip message when it is not; `npm test` and `npm run check` SHALL NOT require installed packages. (ADR-016; ADR-028; ADR-039; DW-022)

#### Scenario: Typecheck passes when TypeScript is installed and sources are clean

- **WHEN** TypeScript is installed in the workspace and `npm run typecheck` runs over clean sources
- **THEN** `tsc --noEmit` exits 0

#### Scenario: Typecheck is skipped cleanly when TypeScript is absent

- **WHEN** TypeScript is not installed and `npm run typecheck` runs
- **THEN** it prints a skip message naming the missing install step and exits 0

#### Scenario: Tests still run with no installed packages

- **WHEN** a contributor runs `npm test` in a fresh clone on Node 24 without `npm install`
- **THEN** every `*.test.ts` file runs and the command exits 0 when all pass

### Requirement: CI runs the gates on every change

CI SHALL run on `pull_request` and on `push` to `docs/foundation` with Node 24: `npm ci`, `npm run check`, the licence check, a secret scan with no secret values in its output, and `openspec validate --all --strict` pinned to OpenSpec 1.16.1. (ADR-028; ADR-036; DW-022)

#### Scenario: A pull request runs the required gates

- **WHEN** a pull request is opened against the repository
- **THEN** CI checks out the revision, installs with `npm ci` on Node 24, and runs tests, licence check, secret scan and strict spec validation

#### Scenario: A secret in the delta fails the secret scan without printing it

- **WHEN** a committed file contains a token matching a secret pattern and the secret scan runs
- **THEN** the scan exits non-zero, naming the file, line and rule, and never prints the matched value

#### Scenario: Typecheck is reported while the baseline is non-zero

- **WHEN** the typecheck baseline is non-zero and CI runs
- **THEN** typecheck runs as a non-blocking job that reports its errors without failing the required gates

#### Scenario: Spec validation uses the pinned OpenSpec version

- **WHEN** CI runs `openspec validate --all --strict`
- **THEN** the OpenSpec version is exactly 1.16.1
