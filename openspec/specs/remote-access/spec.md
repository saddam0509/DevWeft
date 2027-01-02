# remote-access Specification

## Purpose
Defines optional remote access (DW-019, ADR-027): remote mode off by default behind a user-chosen private transport, exact allowed hosts, locally issued single-use pairing codes, hashed remote sessions with scoped access, revocation closing live streams, and status display in `doctor` and the UI.

## Requirements

### Requirement: Remote mode off by default, loopback listener
Remote mode SHALL be off by default and the listener SHALL stay bound to `127.0.0.1` only; DevWeft bundles no VPN, tunnel or proxy (ADR-027; DW-019).

#### Scenario: Listener stays on loopback with remote mode off
- **WHEN** the controller starts with default settings
- **THEN** it listens on `127.0.0.1` only and accepts no remote-mode requests

#### Scenario: Remote request refused while remote mode is off
- **WHEN** a request arrives via a remote host while remote mode is off
- **THEN** admission refuses it and no session or pairing is created

### Requirement: Supported remote transports
Remote access SHALL be reached only via an SSH same-port local forward, or a private mesh VPN plus an HTTPS proxy restricted to that private network; DevWeft SHALL bundle neither transport (ADR-027; DW-019).

#### Scenario: SSH same-port forward reaches the listener
- **WHEN** a user forwards the controller port with `ssh -L <port>:127.0.0.1:<port>`
- **THEN** requests arrive through the loopback listener and still pass normal admission

### Requirement: Allowed hosts are exact and changes need https Origin
The allowed-hosts list (`remote.allowedHosts`, supplied at `serve` invocation, never in a config file per ADR-031) SHALL list exact host names, and any change to a remote-scoped route SHALL require an `https://` `Origin` of that exact host (ADR-027; DW-019, DW-022).

#### Scenario: Unlisted host refused
- **WHEN** a remote request's host is not in `remote.allowedHosts`
- **THEN** admission refuses it with 403 and the handler does not run

#### Scenario: Remote change without https Origin refused
- **WHEN** a remote mutation arrives without an `https://` `Origin` of its allowed host
- **THEN** admission refuses it with 403 and no state changes

### Requirement: Bearer token never accepted remotely
The bearer token file SHALL never be accepted through a remote host, even when the token is correct (ADR-027; DW-019, DW-022).

#### Scenario: Bearer token via remote host refused
- **WHEN** a request presenting the correct bearer token arrives via a remote host
- **THEN** admission refuses it with 401/403 and no principal is granted

### Requirement: Pairing codes are local, single-use, 5-minute
Pairing codes SHALL be issued only locally (CLI/TUI/UI), be single-use, and expire 5 minutes after issue; redemption creates a remote session whose cookie is `SameSite=Lax` with a 12 h `Max-Age`, so an installed app launched from the home screen stays signed in (ADR-027, ADR-046; DW-019).

#### Scenario: Pairing code redeemed for a session
- **WHEN** a remote client presents a fresh, unused pairing code on an allowed host
- **THEN** it receives a `__Host-` `Secure` `HttpOnly` `SameSite=Lax` cookie with `Max-Age=43200` and a hashed `remote_sessions` row is stored

#### Scenario: Pairing code is single-use
- **WHEN** an already-redeemed pairing code is presented again
- **THEN** redemption is refused with 401 and no second session is created

#### Scenario: Pairing code expires after 5 minutes
- **WHEN** a pairing code is presented after its 5-minute validity has elapsed
- **THEN** redemption is refused with 401 and no session is created

#### Scenario: Cross-site change still refused with a Lax cookie
- **WHEN** a page on another site makes the phone send a state-changing request carrying the remote cookie
- **THEN** admission refuses it because the Origin is not `https://<exact host>`

### Requirement: Remote sessions expire after 12 h
Remote sessions SHALL be stored hashed and SHALL expire 12 h after creation; an expired session is refused on every route (ADR-027; DW-019, DW-022).

#### Scenario: Expired remote session refused
- **WHEN** a request presents a remote session cookie older than 12 h
- **THEN** admission refuses it with 401 and the handler does not run

#### Scenario: Remote session survives restart until expiry
- **WHEN** the controller restarts within the 12 h window and the remote presents its session cookie
- **THEN** admission admits it from the hashed stored session

### Requirement: Revocation closes live streams
Revoking one remote session, or all remote sessions, locally SHALL invalidate the session(s) immediately and close their live SSE streams (ADR-027; DW-019, DW-024).

#### Scenario: Revoking one session closes its streams
- **WHEN** a user revokes one remote session with a live SSE stream open
- **THEN** that stream is closed immediately and further requests with its cookie are refused

#### Scenario: Revoking all sessions closes every remote stream
- **WHEN** a user revokes all remote sessions
- **THEN** every remote session is invalidated and every remote live stream closes

### Requirement: Remote sessions and actions are events
Remote session creation, use-sensitive actions and revocation SHALL be written as events in the `events` table (ADR-027, ADR-017; DW-024).

#### Scenario: Pairing and revocation recorded as events
- **WHEN** a pairing is redeemed or a remote session is revoked
- **THEN** an event row records the session id and action and is visible in streams and audit queries

### Requirement: Remote state is shown locally
`doctor` and the web UI SHALL show whether remote mode is on, the allowed hosts, and the active remote sessions (ADR-027; DW-024).

#### Scenario: Doctor shows remote state
- **WHEN** a user runs `devweft doctor` while remote mode is on
- **THEN** the output shows remote mode on, the `remote.allowedHosts` list, and active remote sessions

#### Scenario: Remote mode off is shown as off
- **WHEN** `doctor` runs with remote mode off (the default)
- **THEN** it reports remote mode off and no active remote sessions

### Requirement: No remote settings in files
Remote-access settings and pairing state SHALL never be stored in configuration files; the schema rejects them there, per ADR-031 (ADR-031, ADR-027; DW-019, DW-022).

#### Scenario: Remote settings rejected in a config file
- **WHEN** a config file contains a remote-access or pairing key
- **THEN** validation reports it as an error and the value is not applied

### Requirement: Remote sessions get read, approve and operate
Remote sessions paired after ADR-046 SHALL receive `read`, `approve` and `operate`. Key vault, secrets, provider-account credentials, pairing, remote sessions, remote-mode settings, scope grants, isolation-weakening settings and skill or plugin approval SHALL require `local` and stay unavailable remotely. Sessions paired earlier keep their stored scopes (ADR-046, ADR-027; DW-019).

#### Scenario: Remote read and gate approval admitted
- **WHEN** a remote principal with `read`/`approve` scopes calls a read route or approve/reject gate route
- **THEN** admission passes with those scopes

#### Scenario: Remote operate admitted
- **WHEN** a remote principal paired after ADR-046 plans a task or sends input to a live agent session
- **THEN** admission passes with the `operate` scope

#### Scenario: Remote secrets refused
- **WHEN** a remote principal with `operate` adds or reads a vault key
- **THEN** admission refuses it with 403 and no state changes

#### Scenario: Remote isolation change refused
- **WHEN** a remote principal with `operate` changes the sandbox level, sandbox paths, outbound destinations or allowed runners
- **THEN** admission refuses it with 403 and the configuration is unchanged

#### Scenario: Remote pairing issuance refused
- **WHEN** a remote principal attempts to issue a pairing code
- **THEN** admission refuses it with 403; pairing is issued locally only

#### Scenario: Older session keeps its scopes
- **WHEN** a session paired before ADR-046 holds `read` and `approve` and calls an `operate` route
- **THEN** admission refuses it with 403 `insufficient-scope`

### Requirement: Every route has a declared remote class
Every API route SHALL be classified as `read`, `approve`, `operate` or `local`, and a check SHALL fail when a route is added without a class (ADR-046, ADR-018; DW-022).

#### Scenario: Unclassified route fails the check
- **WHEN** a route is registered that is missing from the classification table
- **THEN** the classification test fails and names the route

### Requirement: Passkey re-confirm for merges and project removal
A remote principal SHALL present a passkey assertion verified within the last 2 minutes for that session and route before a merge into a target branch or a project removal. Without a registered passkey these actions SHALL be refused remotely. Local principals are unaffected (ADR-046; DW-019, DW-022).

#### Scenario: Merge without re-confirm refused
- **WHEN** a remote principal calls one-click merge without a fresh assertion
- **THEN** it gets 403 `reconfirm-required` and the target branch is unchanged

#### Scenario: Merge with fresh assertion admitted
- **WHEN** the same principal first verifies a passkey assertion for that route and then calls one-click merge within 2 minutes
- **THEN** the merge runs

#### Scenario: Replayed assertion refused
- **WHEN** an assertion already used or older than 2 minutes is presented
- **THEN** it gets 403 `reconfirm-required` and nothing changes

#### Scenario: Assertion for another host refused
- **WHEN** an assertion's rpId hash does not match the allowed remote host, or user verification is missing
- **THEN** verification fails and no assertion is recorded

### Requirement: Opt-in Web Push to paired devices
A paired device MAY subscribe to Web Push. The controller SHALL send only `{kind, projectId, taskId}` for awaiting-review, failed, stalled, merge-ready and worker-question events, SHALL accept only `https://` endpoints on the reviewed push-service allowlist, and SHALL delete a session's subscriptions when the session is revoked or expires (ADR-046, ADR-035; DW-019).

#### Scenario: Awaiting review alerts the phone
- **WHEN** a subscribed session exists and a task becomes `awaiting-review`
- **THEN** one encrypted push is sent whose decrypted payload holds only the kind, project id and task id

#### Scenario: Arbitrary endpoint refused
- **WHEN** a subscription names an endpoint host not on the allowlist, or an `http://` URL
- **THEN** it gets 400 and nothing is stored or contacted

#### Scenario: Gone subscription removed
- **WHEN** the push service answers 404 or 410
- **THEN** the subscription is deleted and not retried

#### Scenario: Revoke ends push
- **WHEN** the session is revoked locally
- **THEN** its subscriptions are deleted and no further push is sent

### Requirement: Passkey re-confirm before turning auto-integrate on
A remote principal SHALL present a single-use passkey assertion, verified within the last 2 minutes for that session and for enabling auto-integrate, before turning auto-integrate on. Without a registered passkey the action SHALL be refused remotely. Turning it off and local principals need no assertion. (ADR-046; DW-019, DW-022)

#### Scenario: No assertion
- **WHEN** a remote principal enables auto-integrate without an assertion
- **THEN** it gets 403 `reconfirm-required` and the setting is unchanged

#### Scenario: Fresh assertion
- **WHEN** the principal verifies an assertion for enabling auto-integrate and then enables it within 2 minutes
- **THEN** the setting is on

#### Scenario: Reused or unrelated assertion
- **WHEN** the assertion was already used, has expired or was verified for another action
- **THEN** it gets 403 `reconfirm-required` and the setting is unchanged

### Requirement: Passkey re-confirm before undoing an integration
A remote principal SHALL present a single-use passkey assertion, verified within the last 2 minutes for that session and for undo, before undoing an integration. Local principals need none. (ADR-046; DW-019, DW-022)

#### Scenario: No assertion
- **WHEN** a remote principal calls undo without an assertion
- **THEN** it gets 403 `reconfirm-required` and `ai/integration` is unchanged

#### Scenario: Fresh assertion
- **WHEN** the principal presents a fresh assertion for undo
- **THEN** the undo runs
