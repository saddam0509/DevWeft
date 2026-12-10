# repository-build Specification

## ADDED Requirements

### Requirement: A single executable is built where Node supports it, with the npm package as fallback
Where Node 26 `--build-sea` supports it (Linux, Windows, macOS arm64), `npm run sea` SHALL build the `devweft` CLI as an unsigned SEA single executable with SHA-256 checksums beside it and nothing uploaded; elsewhere the npm package SHALL remain the first-class fallback (ADR-016; ADR-020; ADR-023; DW-022).

#### Scenario: SEA builds and its smoke test passes
- **WHEN** a contributor on Linux runs `npm run sea` with Node 26 and dependencies installed
- **THEN** an unsigned `devweft` binary and `SHA256SUMS` are written, and `<binary> version` and `<binary> doctor --json` exit 0

#### Scenario: CI smoke-tests the SEA and uploads nothing
- **WHEN** CI runs on a pull request
- **THEN** the `sea` job builds the SEA on ubuntu-latest with Node 26 and runs `<binary> --version` and `<binary> doctor --json`, uploading no artefact

#### Scenario: Unsupported platform falls back to npm
- **WHEN** `npm run sea` runs on macOS x64
- **THEN** it refuses without writing a partial artefact and names the npm package as the fallback, which installs and runs normally
