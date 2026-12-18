# repository-build delta

## MODIFIED Requirements

### Requirement: CI runs the gates on every change

CI SHALL run on `pull_request` and on `push` to `docs/foundation` with Node 24: `npm ci`, then `npm run check`, the licence check, a secret scan with no secret values in its output, and `openspec validate --all --strict` pinned to OpenSpec 1.16.1; the web and website build and test steps SHALL run only after that `npm ci` install. The secret scan SHALL cover every text file, including `*.test.ts` files and `docs/research/evidence/`, skipping only binary files, `.git`, `node_modules`, `graphify-out` and the scanner's own files; known fake fixture values SHALL be allowlisted by exact path, rule and SHA-256 of the matched text, never as plaintext secrets, and any other match SHALL fail the scan. (ADR-016; ADR-028; ADR-029; ADR-036; DW-022; F10)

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

## ADDED Requirements

### Requirement: Tag releases build unsigned checksummed artefacts

A `v*` tag SHALL run `.github/workflows/release.yml`: run lint, typecheck, the web build, the licence check and the secret scan on Node 24; build the release artefacts and the SEA binary (Node 26); smoke-test the binary; write one sorted `SHA256SUMS`; attach the files to an unsigned GitHub Release. It SHALL use only SHA-pinned official actions and SHALL NOT read repository secrets or publish to npm. (ADR-028; F9)

#### Scenario: A tag build attaches checksummed unsigned artefacts

- **WHEN** a `v*` tag is pushed
- **THEN** the workflow verifies the gates, builds the binary and tarball, checks `SHA256SUMS`, and creates a GitHub Release marked unsigned

#### Scenario: No npm publish or signing step exists

- **WHEN** the workflow file is reviewed
- **THEN** it contains no npm publish step, no signing or notarization step and no `secrets.` reference
