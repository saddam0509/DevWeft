## ADDED Requirements

### Requirement: Requirements chat uses connected providers
The Chat & spec page SHALL let a person start a requirements chat by picking a provider registered on Connections (with its known models) or a registered agent CLI, without typing a base URL. For a session whose base URL matches a registered provider, the controller SHALL send that provider's vault-bound key and SHALL NOT return or log it; the `DEVWEFT_IDEATION_API_KEY` environment variable remains a fallback.

#### Scenario: Local provider chat needs no environment key
- **WHEN** a person picks the registered local provider `ollama-e2e` and one of its models and starts a chat
- **THEN** the session uses the provider's base URL, cost class free, and replies without any server environment variable

#### Scenario: Registered key is used by reference
- **WHEN** a session's base URL equals a registered provider's base URL that has a vault key bound
- **THEN** the upstream call carries that key and no API response contains it

### Requirement: Integrated tasks show the merge step
A task in `integrated` SHALL show the merge step on the task page and on Reviews: the git command that merges `ai/integration` into the project's target branch, an action that opens a shell session in the project with that command typed but not run, and Approve merge, which calls `POST /v1/tasks/:id/approve-merge` and shows the controller's refusal text when the merge is not yet in the target branch. DevWeft SHALL NOT run the merge itself (ADR-028).

#### Scenario: Approve before merging explains what to do
- **WHEN** a person presses Approve merge before `ai/integration` is merged into `main`
- **THEN** the page shows the controller's message naming the git command and the task stays `integrated`

#### Scenario: Merge from the web terminal
- **WHEN** a person presses Open terminal with the command
- **THEN** a project shell session opens in the web terminal with the merge command typed and not executed

### Requirement: Vault unlock from the Keys page
When the vault is locked and the controller offers unlock, the Keys page SHALL show a passphrase field that calls `POST /v1/vault/unlock`; the passphrase SHALL NOT be stored in the browser or echoed back.

#### Scenario: Unlock with a passphrase
- **WHEN** a person enters the vault passphrase and presses Unlock
- **THEN** the lock state refreshes to unlocked and Add a key becomes usable

### Requirement: Run settings editable on the web
Settings General SHALL edit `testCommand`, `maxWorkers` and `stallMinutes` through `PUT /v1/config/:key`, showing schema refusals inline. Spend, sandbox, egress, gateway and editor keys SHALL stay CLI-only.

#### Scenario: Change the worker cap
- **WHEN** a local person sets max workers to 3 and saves
- **THEN** the controller stores 3 and the field shows the saved value

### Requirement: Web-first empty states
Empty states on Tasks and Keys SHALL name the web action that fills them (New task, Chat & spec, Add a key) rather than a CLI command. The project folder browser SHALL hide dot-folders.

#### Scenario: Empty project tasks
- **WHEN** a project has no tasks
- **THEN** the empty state offers New task and Chat & spec, with no CLI command

## MODIFIED Requirements

### Requirement: Vault page over the vault routes

The UI SHALL provide a Vault view backed by `GET /v1/vault/status` and `GET /v1/vault/keys` showing backend kind, locked state, and per-key provider, label, last-4 fingerprint and added time, with explicit loading, empty, error and success states. (DW-006, DW-003; ADR-041, ADR-018).

#### Scenario: Status and keys render from the routes
- **WHEN** an admitted user opens Vault and both routes return 200
- **THEN** the backend kind and locked state show, and each key's provider, label, fingerprint and added time render as metadata only

#### Scenario: Empty vault is contextual with a CLI hint
- **WHEN** `GET /v1/vault/keys` returns an empty list
- **THEN** the view shows "No keys in the vault yet" with a hint naming the Add a key action (web-only-journey: not a CLI command), never a blank screen

#### Scenario: Vault failure shows the server message
- **WHEN** a vault route fails with an error envelope
- **THEN** the view shows the server message with retry where meaningful
