# repository-build Specification

## Purpose
How the repository builds, tests and enforces module boundaries: tests run on Node 24 with no installed packages, and modules import each other only through their port file. (ADR-016; ADR-029; ADR-039; PRD DW-022)

## Requirements

### Requirement: Core tests run on Node 24 with no installed packages
The repository SHALL run the `packages/devweft` core unit tests (`packages/devweft/src/**/*.test.ts`, plus `scripts/*.test.ts`) with no package installation step on Node 24 or later, by running TypeScript sources directly with `node --test`; workspace package tests (`packages/web`, `site/`, Ink/React surfaces in `packages/devweft`) SHALL require `npm ci` first. (ADR-016; ADR-029; ADR-039; DW-022)

#### Scenario: Fresh clone runs the tests
- **WHEN** a contributor runs a `packages/devweft` core unit test directly with `node --test` in a fresh clone on Node 24 without `npm install`
- **THEN** the core `*.test.ts` files run and the command exits 0 when all pass, with no installed packages required

#### Scenario: Bare workspace tests skip dependency-backed tests
- **WHEN** a contributor runs `npm test` or `npm run check` in a fresh clone on Node 24 without `npm install`
- **THEN** the core unit tests run, and dependency-backed workspace tests (web, website, Ink/React) skip with a clear message naming the missing install, rather than claiming a full workspace pass

#### Scenario: Installed workspace runs the full suite
- **WHEN** a contributor runs `npm ci` and then `npm test` on Node 24
- **THEN** every `*.test.ts` file in the workspace runs, including the web, website and Ink/React-backed tests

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

CI SHALL run on `pull_request` and on `push` to `dev` with Node 24: `npm ci`, then `npm run check`, the licence check, a secret scan that prints no secret value, and `openspec validate --all --strict` pinned to OpenSpec 1.16.1; web and website build/test steps run after `npm ci`. The secret scan SHALL cover every text file, tests and evidence included, with a hashed allowlist for known fake fixtures only. (ADR-016; ADR-028; ADR-029; ADR-036; DW-022; F10)

#### Scenario: A pull request runs the required gates

- **WHEN** a pull request is opened against the repository
- **THEN** CI checks out the revision, installs with `npm ci` on Node 24, and runs `npm run check`, the web and website test/build steps, licence check, secret scan and strict spec validation

#### Scenario: A secret in the delta fails the secret scan without printing it

- **WHEN** a committed file contains a token matching a secret pattern and the secret scan runs
- **THEN** the scan exits non-zero, naming the file, line and rule, and never prints the matched value

#### Scenario: A canary secret in a test or evidence file fails the scan

- **WHEN** a `*.test.ts` file or an evidence file contains a token that is not in the hashed allowlist
- **THEN** the scan reports that file, line and rule; an allowlisted fake value passes only in its exact allowlisted path and rule

#### Scenario: Typecheck is reported while the baseline is non-zero

- **WHEN** the typecheck baseline is non-zero and CI runs
- **THEN** typecheck runs as a non-blocking job that reports its errors without failing the required gates

#### Scenario: Spec validation uses the pinned OpenSpec version

- **WHEN** CI runs `openspec validate --all --strict`
- **THEN** the OpenSpec version is exactly 1.16.1

### Requirement: A single executable is built where Node supports it, with the npm package as fallback
Where Node 26 `--build-sea` supports it (Linux, Windows, macOS arm64), `npm run sea` SHALL build an unsigned SEA `devweft` with embedded web UI assets and SHA-256 checksums beside it, uploading nothing; elsewhere the npm package SHALL remain the first-class fallback (ADR-016; ADR-019; ADR-020; ADR-023; DW-003; DW-022).

#### Scenario: SEA builds and its smoke test passes
- **WHEN** a contributor on Linux runs `npm run sea` with Node 26 and dependencies installed
- **THEN** an unsigned `devweft` binary and `SHA256SUMS` are written, and `<binary> version` and `<binary> doctor --json` exit 0

#### Scenario: Packaged `--version` prints the version string
- **WHEN** a user runs the built executable as `<binary> --version`
- **THEN** stdout is `devweft <VERSION>` with no help text, and the exit code is `0` (DW-003; ADR-020)

#### Scenario: CI smoke-tests the SEA and uploads nothing
- **WHEN** CI runs on a pull request
- **THEN** the `sea` job builds the SEA on ubuntu-latest with Node 26 and runs `<binary> --version` and `<binary> doctor --json`, uploading no artefact

#### Scenario: Unsupported platform falls back to npm
- **WHEN** `npm run sea` runs on macOS x64
- **THEN** it refuses without writing a partial artefact and names the npm package as the fallback, which installs and runs normally

#### Scenario: Packaged executable starts serve in a disposable home
- **WHEN** the built executable runs `serve` with a fresh temporary home directory and no optional browser package loadable
- **THEN** it binds the loopback listener, writes its discovery file and UI bootstrap URL, exchanges the bootstrap ticket for a session cookie (HTTP 303), answers the authenticated version route, and — with the session cookie — answers `GET /` with the DevWeft UI index (HTTP 200) and exits 0 for the client commands that follow; no web dist directory beside the binary is required or consulted

#### Scenario: CI starts the packaged executable and stops only its child
- **WHEN** the CI `sea` job starts the built executable in a disposable home
- **THEN** it verifies the version route, the bootstrap handoff (303 + session cookie), and that `GET /` with the session cookie serves the DevWeft UI index from the binary alone, stops only the child process it started, and fails the job if the executable exits before listening, never answers, or serves the API `not-found` envelope at `GET /`

#### Scenario: Packaged startup failure fails the smoke
- **WHEN** the packaged executable exits before binding its loopback listener during the smoke
- **THEN** the smoke reports the failure with the executable's stderr and the job fails, rather than passing on `version`/`doctor` alone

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

### Requirement: SEA build embeds the built web UI assets
`npm run sea` SHALL build the web UI with the existing approved build and embed every file of its output directory into the single executable at build time, so the artefact needs no sibling files to serve the UI; it SHALL also embed the shipped `THIRD-PARTY-NOTICES.md` under a stable asset key so licence views work from the binary alone; a build that cannot produce those assets SHALL fail without writing a partial executable (DW-001; DW-003; ADR-019; ADR-020).

#### Scenario: SEA build refuses when the web build cannot run
- **WHEN** `npm run sea` runs without the web UI build tooling available and with no previously built web output to embed
- **THEN** it exits non-zero naming the missing prerequisite, and writes no executable and no checksums

#### Scenario: Embedded assets are the approved web build output
- **WHEN** the SEA build embeds assets
- **THEN** the embedded files are exactly the output of the normal `web:build` step (index page plus its hashed assets), with no added, substituted, or stale files

#### Scenario: SEA build refuses when notices cannot be embedded
- **WHEN** `npm run sea` runs where the notices file cannot be located
- **THEN** it exits non-zero naming the missing input, and writes no executable and no checksums

### Requirement: Unembedded packaged builds keep the honest absence
A packaged executable built without embedded web assets SHALL keep the existing honest behaviour — `GET /` returns the API `not-found` envelope after bootstrap — and SHALL NOT claim, fabricate, or partially serve a UI shell (DW-003; ADR-019).

#### Scenario: Asset-less binary answers the envelope, not a fake shell
- **WHEN** an admitted client requests `GET /` from a packaged executable that carries no embedded web assets
- **THEN** it receives the existing `not-found` error envelope and no HTML shell

### Requirement: Tag releases build unsigned checksummed artefacts

A `v*` tag SHALL run `.github/workflows/release.yml`: run lint, typecheck, the web build, the licence check and the secret scan on Node 24; build the artefacts and the Linux SEA binary (Node 26); smoke-test it; create a draft release; on `windows-latest` build and smoke-test `devweft-windows-x64.exe`, add it to one sorted `SHA256SUMS`, then publish. It SHALL use only SHA-pinned official actions and SHALL NOT read repository secrets or publish to npm. (ADR-028; F9)

#### Scenario: A tag build attaches checksummed unsigned artefacts

- **WHEN** a `v*` tag is pushed
- **THEN** the workflow verifies the gates, builds the Linux and Windows binaries and the tarball, checks `SHA256SUMS`, and publishes a GitHub Release marked unsigned

#### Scenario: A failed Windows build publishes nothing

- **WHEN** the Windows job fails
- **THEN** the release stays a draft and no published release changes

#### Scenario: No npm publish or signing step exists

- **WHEN** the workflow file is reviewed
- **THEN** it contains no npm publish step, no signing or notarization step and no `secrets.` reference

### Requirement: The boundary check passes on the main tree

`node scripts/check-boundaries.ts` SHALL exit 0 on every commit, test files and the CLI included. A module that needs a symbol from another module SHALL get it through that module's `index.ts`, or through `pure.ts` where the symbol must stay free of Ink and React. (ADR-029; DW-022)

#### Scenario: CLI uses the Ink-free port of the TUI

- **WHEN** `cli/tui.ts` needs `recoveryLines` or `enableMouseMode`
- **THEN** it imports them from `tui/pure.ts`, and the boundary check passes

#### Scenario: Tests do not reach into another module's private files

- **WHEN** `ideation/ideation.test.ts` needs a store and a controller
- **THEN** it builds them from `store/index.ts` and `controller/index.ts`, and the boundary check passes
