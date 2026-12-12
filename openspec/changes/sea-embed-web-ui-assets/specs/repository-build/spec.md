# repository-build Specification Delta

## MODIFIED Requirements

### Requirement: A single executable is built where Node supports it, with the npm package as fallback
Where Node 26 `--build-sea` supports it (Linux, Windows, macOS arm64), `npm run sea` SHALL build the `devweft` CLI as an unsigned SEA single executable with the built web UI assets embedded in it, SHA-256 checksums beside it and nothing uploaded; elsewhere the npm package SHALL remain the first-class fallback (ADR-016; ADR-019; ADR-020; ADR-023; DW-003; DW-022). The packaged executable SHALL start its controller and loopback UI bootstrap handoff without optional packages installed and without any files beside the binary, and CI SHALL prove that start on every pull request.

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

## ADDED Requirements

### Requirement: SEA build embeds the built web UI assets
`npm run sea` SHALL build the web UI with the existing approved build and embed every file of its output directory into the single executable at build time, so the artefact needs no sibling files to serve the UI; a build that cannot produce those assets SHALL fail without writing a partial executable (DW-003; ADR-019; ADR-020).

#### Scenario: SEA build refuses when the web build cannot run
- **WHEN** `npm run sea` runs without the web UI build tooling available and with no previously built web output to embed
- **THEN** it exits non-zero naming the missing prerequisite, and writes no executable and no checksums

#### Scenario: Embedded assets are the approved web build output
- **WHEN** the SEA build embeds assets
- **THEN** the embedded files are exactly the output of the normal `web:build` step (index page plus its hashed assets), with no added, substituted, or stale files

### Requirement: Unembedded packaged builds keep the honest absence
A packaged executable built without embedded web assets SHALL keep the existing honest behaviour — `GET /` returns the API `not-found` envelope after bootstrap — and SHALL NOT claim, fabricate, or partially serve a UI shell (DW-003; ADR-019).

#### Scenario: Asset-less binary answers the envelope, not a fake shell
- **WHEN** an admitted client requests `GET /` from a packaged executable that carries no embedded web assets
- **THEN** it receives the existing `not-found` error envelope and no HTML shell
