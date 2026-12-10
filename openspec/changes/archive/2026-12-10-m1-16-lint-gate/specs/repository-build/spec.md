## ADDED Requirements

### Requirement: Lint runs as a CI gate

`npm run lint` SHALL run oxlint with its default correctness rules over `packages/*/src` and `scripts`, exit non-zero on any finding, and run in the CI `check` job on every pull request; `npm test` and `npm run check` SHALL NOT require it. (ADR-016; ADR-028; DW-022)

#### Scenario: Clean sources lint clean

- **WHEN** `npm run lint` runs over the committed sources in CI after `npm run check`
- **THEN** it exits 0 and the CI check job passes

#### Scenario: A correctness finding fails the gate

- **WHEN** a committed file under `packages/*/src` or `scripts` contains a correctness finding and `npm run lint` runs
- **THEN** it exits non-zero naming the file, line and rule, and the CI check job fails

#### Scenario: Tests stay install-free

- **WHEN** a contributor runs `npm test` or `npm run check` in a fresh clone on Node 24 without `npm install`
- **THEN** every `*.test.ts` file runs and the command exits 0 when all pass, without invoking oxlint
