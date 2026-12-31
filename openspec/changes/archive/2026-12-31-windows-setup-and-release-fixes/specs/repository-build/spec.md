## MODIFIED Requirements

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
