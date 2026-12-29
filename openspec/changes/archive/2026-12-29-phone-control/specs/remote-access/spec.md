## REMOVED Requirements

### Requirement: Default remote scopes are read and approve
**Reason**: ADR-046 lets paired phones operate DevWeft; terminal input and most settings are no longer local-only.
**Migration**: replaced by "Remote sessions get read, approve and operate". Sessions paired earlier keep `read` and `approve`.

## MODIFIED Requirements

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

## ADDED Requirements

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
