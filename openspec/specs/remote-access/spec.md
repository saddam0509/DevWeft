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
Pairing codes SHALL be issued only locally (CLI/TUI/UI), be single-use, and expire 5 minutes after issue; redemption creates a remote session (ADR-027; DW-019).

#### Scenario: Pairing code redeemed for a session
- **WHEN** a remote client presents a fresh, unused pairing code on an allowed host
- **THEN** it receives a `__Host-` `Secure` `HttpOnly` `SameSite=Strict` cookie and a hashed `remote_sessions` row is stored

#### Scenario: Pairing code is single-use
- **WHEN** an already-redeemed pairing code is presented again
- **THEN** redemption is refused with 401 and no second session is created

#### Scenario: Pairing code expires after 5 minutes
- **WHEN** a pairing code is presented after its 5-minute validity has elapsed
- **THEN** redemption is refused with 401 and no session is created

### Requirement: Remote sessions expire after 12 h
Remote sessions SHALL be stored hashed and SHALL expire 12 h after creation; an expired session is refused on every route (ADR-027; DW-019, DW-022).

#### Scenario: Expired remote session refused
- **WHEN** a request presents a remote session cookie older than 12 h
- **THEN** admission refuses it with 401 and the handler does not run

#### Scenario: Remote session survives restart until expiry
- **WHEN** the controller restarts within the 12 h window and the remote presents its session cookie
- **THEN** admission admits it from the hashed stored session

### Requirement: Default remote scopes are read and approve
Remote principals SHALL by default receive only `read` and `approve` scopes; terminal input, settings, accounts, secrets, skill approval and pairing SHALL require the `local` scope and stay unavailable remotely (ADR-027; DW-019).

#### Scenario: Remote read and gate approval admitted
- **WHEN** a remote principal with `read`/`approve` scopes calls a read route or approve/reject gate route
- **THEN** admission passes with those scopes

#### Scenario: Remote terminal input refused
- **WHEN** a remote principal attempts a terminal-input (local-scope) route
- **THEN** admission refuses it with 403 `insufficient-scope` and no state changes

#### Scenario: Remote settings change refused
- **WHEN** a remote principal attempts a settings, accounts or secrets route
- **THEN** admission refuses it with 403 and no state changes

#### Scenario: Remote pairing issuance refused
- **WHEN** a remote principal attempts to issue a pairing code
- **THEN** admission refuses it with 403; pairing is issued locally only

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
