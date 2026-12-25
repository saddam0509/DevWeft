## ADDED Requirements

### Requirement: Registration detects the repository's branch
When a project is registered without an explicit target branch, the controller SHALL record the repository's current branch (`HEAD`), then `origin/HEAD` without the remote prefix, and SHALL fall back to `main` only when neither resolves (DW-PRJ, ADR-028).

#### Scenario: Repository on master
- **WHEN** an existing repository whose HEAD is `master` is registered without a target branch
- **THEN** the project's target branch is `master`

#### Scenario: Explicit target branch wins
- **WHEN** a repository on `master` is registered with target branch `release`
- **THEN** the project's target branch is `release`

#### Scenario: Branch cannot be detected
- **WHEN** the path has no resolvable HEAD or origin/HEAD
- **THEN** the project's target branch is `main`
