## MODIFIED Requirements

### Requirement: Three auth methods, recorded by name only
Connection SHALL support the user's existing `gh` auth, the user's Git credential helper, or SSH, recording only the auth method name; `keychain-token` SHALL be refused for new connections because no stored token is read. (DW-014; ADR-021, ADR-028)

#### Scenario: Connect with gh auth
- **WHEN** a user connects a local bare repository with auth method `gh`
- **THEN** the `remotes` row stores `auth: gh` and no credential value

#### Scenario: Connect with credential helper
- **WHEN** a user connects a local bare repository with auth method `credential-helper`
- **THEN** the `remotes` row stores `auth: credential-helper` and no credential value

#### Scenario: Connect with keychain token
- **WHEN** a user asks the controller to connect with auth method `keychain-token`
- **THEN** the request is refused with an explanation and no `remotes` row is stored

#### Scenario: Auth method does not match the URL
- **WHEN** a user connects an `https://` URL with `ssh-agent`, or an SSH URL with `gh`
- **THEN** the request is refused before any network call

### Requirement: Credentials are never stored or emitted
The system SHALL NOT write credential values to the store, config files, logs or events; remote records hold the auth method name only and all emitted text passes `redact()`. (DW-023; ADR-021)

#### Scenario: Credential absent from store and config
- **WHEN** a remote is connected and a push is made while a known token value is in use by the user's Git setup
- **THEN** searching the store and config files for that value finds nothing; only the auth method name is present

#### Scenario: Credential redacted from events and logs
- **WHEN** a push attempt would emit an event or log line containing the credential or a token-shaped string
- **THEN** clients and stored logs receive `[REDACTED:<kind>]` in its place and the raw value appears nowhere

#### Scenario: Credentials in an older stored URL
- **WHEN** a remote stored before URL validation holds credentials in its URL and the API returns it
- **THEN** the URL is returned without the credentials or query string

## ADDED Requirements

### Requirement: GitHub operations target the connected repository
Every GitHub operation SHALL pass the repository derived from the connected URL to `gh` and SHALL refuse URLs that do not name one on GitHub or an explicitly configured host. (DW-014; ADR-028)

#### Scenario: Explicit repository
- **WHEN** the remote is `git@github.com:acme/app.git` and issues are read
- **THEN** the stubbed `gh` call includes `--repo github.com/acme/app`

#### Scenario: Remote without a GitHub repository
- **WHEN** issues are read for a local path remote
- **THEN** the operation fails with an explanation and `gh` is not called

#### Scenario: Other hosts
- **WHEN** issues are read for a remote on a host other than GitHub
- **THEN** `gh` is called only if that host, with any non-default HTTPS port, is explicitly configured

### Requirement: Pull requests open without a prompt
Opening a pull request SHALL supply a title and body and SHALL accept only task branches. (DW-014; ADR-028)

#### Scenario: Default title and body
- **WHEN** a pull request is requested for `task/t1-work` with no title
- **THEN** the stubbed `gh pr create` call has a non-empty title and body and base `ai/integration`

#### Scenario: Invalid head branch
- **WHEN** a pull request is requested for `main`
- **THEN** the operation fails and `gh` is not called

### Requirement: Task pushes publish the task checkout's commits
A task branch push SHALL publish the tip in the task's checkout, or the repository ref when no checkout exists, from the registered repository and SHALL scan the lines added by every published commit for secrets first. (DW-014, DW-023; ADR-022, ADR-028)

#### Scenario: Work exists only in the checkout
- **WHEN** the repository ref is at the base and the checkout holds a newer commit
- **THEN** the bare remote receives the newer commit and the repository ref is unchanged

#### Scenario: Secret in task commits
- **WHEN** a task commit adds a token-shaped string
- **THEN** the push fails, names the file and line only, and nothing is pushed

#### Scenario: Checkout removed
- **WHEN** the task checkout is gone and the repository ref has no commits after the task's base, whether the base is a commit, a named ref or missing
- **THEN** the push fails with an explanation

#### Scenario: Hidden content
- **WHEN** a secret is added only in a merge commit, in a file holding NUL bytes, or on a line that looks like a diff header
- **THEN** the push fails and nothing is pushed

#### Scenario: Too much to scan
- **WHEN** the task commits hold more than 64 MB of changes
- **THEN** the push fails, names the limit and nothing is pushed

#### Scenario: No task checkout
- **WHEN** a task branch is pushed from the repository ref
- **THEN** its commits are scanned in the same way

#### Scenario: Rewritten history
- **WHEN** the checkout tip does not descend from the recorded base commit
- **THEN** the push fails and nothing is pushed

#### Scenario: Remote changed during a push
- **WHEN** the scope is removed or the remote URL changes while the remote is being checked
- **THEN** nothing is pushed

#### Scenario: Remote does not answer
- **WHEN** the remote check times out
- **THEN** the push fails as a network error without a further attempt

### Requirement: Connecting verifies project, URL and reachability
The controller SHALL store a remote only for a registered project, with a well-formed credential-free URL that answers one `git ls-remote`. (DW-014, DW-023; ADR-021)

#### Scenario: Unknown project
- **WHEN** a remote is connected for an unregistered project
- **THEN** the request is refused and nothing is stored

#### Scenario: Credentials in the URL
- **WHEN** the URL is `https://user:secret@host/o/r.git`
- **THEN** the request is refused and the error does not contain the secret

#### Scenario: Unreachable remote
- **WHEN** the remote path does not exist
- **THEN** the request is refused with the reason and nothing is stored

#### Scenario: Ambiguous URL
- **WHEN** a URL holds backslashes, `..` segments, a query, ambiguous user information or a network share path
- **THEN** the request is refused

### Requirement: Remote failures are reported clearly
The CLI SHALL exit 1 and show the reason and detail when a push or GitHub operation fails, in text and JSON. (DW-014; ADR-020)

#### Scenario: Refused push
- **WHEN** `devweft remote push` is refused
- **THEN** it prints the refusal and exits 1

#### Scenario: Failed issue read as JSON
- **WHEN** `devweft remote issues --json` fails
- **THEN** the JSON includes `ok: false` and the reason
