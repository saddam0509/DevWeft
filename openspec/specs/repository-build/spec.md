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
