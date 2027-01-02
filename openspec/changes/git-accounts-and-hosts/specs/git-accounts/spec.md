## ADDED Requirements

### Requirement: Several Git accounts
A local human SHALL be able to add, test, edit and remove several Git accounts in the web UI and CLI, and assign one to each project. (DW-006, DW-014; ADR-018)

#### Scenario: Two accounts on one host
- **WHEN** a user adds work and personal accounts and assigns one to each of two projects
- **THEN** each project's requests use only its own account

#### Scenario: Removing an account in use
- **WHEN** a user removes an account assigned to a project
- **THEN** removal is refused and the project is named

#### Scenario: Agent cannot manage accounts
- **WHEN** an agent or remote principal tries to add an account
- **THEN** the request is refused

### Requirement: Git tokens stay in the vault
Git tokens SHALL be stored in the key vault, never returned by the API, and given to Git only for the account's host during one command, outside arguments, environment and files. (DW-023; ADR-021, ADR-041)

#### Scenario: Token withheld from another host
- **WHEN** the credential helper is asked for a different host
- **THEN** it returns nothing

#### Scenario: Locked vault
- **WHEN** a push needs a token and the vault is locked
- **THEN** the push fails with an unlock hint and no other credential is tried

### Requirement: Host adapters
Pull or merge requests and issue actions SHALL go through a host adapter for GitHub, GitLab, Gitea/Forgejo or Bitbucket, behind the existing scopes. (DW-014; ADR-028)

#### Scenario: GitLab merge request
- **WHEN** `open-pr` is approved and a stubbed GitLab server accepts the request
- **THEN** a merge request is created in that project and its URL returned

#### Scenario: Unsupported action
- **WHEN** issues are requested on a plain Git remote
- **THEN** the action is refused as unsupported and no request is sent

### Requirement: Trust for self-hosted servers
A user SHALL be able to trust a private certificate authority per account and confirm an SSH host key; verification SHALL never be disabled. (DW-014, DW-023)

#### Scenario: Private CA
- **WHEN** a local test server uses a private CA that the account trusts
- **THEN** the connection succeeds, and an account without that CA fails

#### Scenario: Changed host key
- **WHEN** a server presents a different SSH host key from the confirmed one
- **THEN** the connection is refused

### Requirement: User-chosen pull request target
A local human SHALL be able to choose the target branch of a pull or merge request, defaulting to `ai/integration`, without merging it or widening push rules. (DW-014; ADR-028)

#### Scenario: Request against main
- **WHEN** the user opens a request from a task branch to `main` on a stubbed host
- **THEN** the request targets `main`, auto-merge stays off and nothing is pushed to `main`

#### Scenario: Invalid target
- **WHEN** the target does not exist on the remote or equals the source
- **THEN** the request is refused and nothing is created
