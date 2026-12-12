# repository-build Specification Delta

## MODIFIED Requirements

### Requirement: A single executable is built where Node supports it, with the npm package as fallback
Where Node 26 `--build-sea` supports it (Linux, Windows, macOS arm64), `npm run sea` SHALL build the `devweft` CLI as an unsigned SEA single executable with SHA-256 checksums beside it and nothing uploaded; elsewhere the npm package SHALL remain the first-class fallback (ADR-016; ADR-020; ADR-023; DW-022). Where the artefact is built, the packaged executable SHALL start its controller and loopback UI bootstrap handoff (and project setup) without optional packages installed, and CI SHALL prove that start on every pull request. UI handoff means the bootstrap ticket exchanges for a session cookie and authenticated API routes answer; embedding the web UI assets inside the SEA remains a separate packaging change, so packaged `GET /` MAY honestly return the API `not-found` envelope until that lands.

#### Scenario: SEA builds and its smoke test passes
- **WHEN** a contributor on Linux runs `npm run sea` with Node 26 and dependencies installed
- **THEN** an unsigned `devweft` binary and `SHA256SUMS` are written, and `<binary> version` and `<binary> doctor --json` exit 0

#### Scenario: CI smoke-tests the SEA and uploads nothing
- **WHEN** CI runs on a pull request
- **THEN** the `sea` job builds the SEA on ubuntu-latest with Node 26 and runs `<binary> --version` and `<binary> doctor --json`, uploading no artefact

#### Scenario: Unsupported platform falls back to npm
- **WHEN** `npm run sea` runs on macOS x64
- **THEN** it refuses without writing a partial artefact and names the npm package as the fallback, which installs and runs normally

#### Scenario: Packaged executable starts serve in a disposable home
- **WHEN** the built executable runs `serve` with a fresh temporary home directory and no optional browser package loadable
- **THEN** it binds the loopback listener, writes its discovery file and UI bootstrap URL, exchanges the bootstrap ticket for a session cookie (HTTP 303), answers the authenticated version route, and exits 0 for the client commands that follow; `GET /` either serves the DevWeft UI index when assets are embedded or returns the honest API `not-found` envelope when they are not

#### Scenario: CI starts the packaged executable and stops only its child
- **WHEN** the CI `sea` job starts the built executable in a disposable home
- **THEN** it verifies the version route and the bootstrap handoff (303 + session cookie), stops only the child process it started, and fails the job if the executable exits before listening or never answers

#### Scenario: Packaged startup failure fails the smoke
- **WHEN** the packaged executable exits before binding its loopback listener during the smoke
- **THEN** the smoke reports the failure with the executable's stderr and the job fails, rather than passing on `version`/`doctor` alone
