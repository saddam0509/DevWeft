## REMOVED Requirements

### Requirement: Plugin approvals deferred to M7-02

**Reason**: M7-02/M7-02b shipped the plugin intake core and the loopback plugin routes (`GET /v1/plugins`, `GET /v1/plugins/:id`, `POST /v1/plugins/:id/commands`), so the stated blocker — no plugin-approval HTTP route — no longer exists; the web UI gains a Plugins view instead.

**Migration**: The Plugins view requirement below replaces it: plugin intake review, scope-gated decisions and the full-network acknowledgement live in the new view, and the Skills view note is removed.

## ADDED Requirements

### Requirement: Plugin approvals in the UI

The UI SHALL list plugin intakes from `GET /v1/plugins` (state, digest, licence), show each detail from `GET /v1/plugins/:id` before any decision, and render approve/reject/revoke only with `local` scope, confirming the item before exactly one command POST. (DW-012, DW-024; ADR-034, ADR-019, ADR-018).

#### Scenario: Scoped plugin approval confirms before mutating
- **WHEN** a `local`-scoped user activates Approve on a plugin intake
- **THEN** a confirmation naming the intake (id, name, digest, status) is shown first, and confirming sends exactly one approve command

#### Scenario: Rapid repeated confirmation sends one request
- **WHEN** the user confirms repeatedly while the decision POST is still in flight
- **THEN** exactly one command POST is sent, Confirm stays disabled until the send settles, and a failed send can be retried

#### Scenario: Approve-only session sees plugins read-only
- **WHEN** the session holds `approve` but not `local` scope (an approve-only remote session)
- **THEN** no plugin approve/reject/revoke control is rendered and no mutation is sent, because the decision endpoint requires `local` scope

#### Scenario: Unscoped plugin approval sends nothing
- **WHEN** the session does not hold `local` scope
- **THEN** no plugin approve/reject/revoke control is rendered and no mutation is sent

#### Scenario: Plugin detail shows declared capabilities and findings
- **WHEN** a user expands a plugin intake in the Plugins view
- **THEN** its declared port, read/write paths, origins, risk, warnings and stored findings are shown as inert text before any decision

### Requirement: Full-network acknowledgement in the UI

When a plugin detail declares network origins (`fullNetwork: true`), the approval confirmation SHALL show the full-network disclosure and SHALL send no approve request until the user explicitly ticks the acknowledgement; the sent command SHALL then carry `acknowledgeFullNetwork: true`, and the server SHALL remain the authority that refuses approval without it. (DW-012, DW-022; ADR-034, ADR-018).

#### Scenario: No acknowledgement, no approve request
- **WHEN** a plugin declares origins and the approver has not ticked the full-network acknowledgement
- **THEN** the Confirm approval control stays disabled, no approve request is sent, and the disclosure text is visible

#### Scenario: Acknowledged approval carries the flag
- **WHEN** the approver ticks the acknowledgement and confirms
- **THEN** exactly one approve command is sent with `acknowledgeFullNetwork: true`

### Requirement: Plugin text rendered inert

Plugin-supplied text in the Plugins view (name, source name, warnings, finding messages, approval text) SHALL render as inert data only — never raw HTML — under the unchanged strict CSP, and the view SHALL show explicit loading, empty and error states on API failure. (DW-022, DW-023; ADR-019).

#### Scenario: Malicious plugin text stays inert
- **WHEN** a plugin name, warning or finding message contains `<script>` or HTML handlers
- **THEN** the text is shown escaped, no script executes, and no DOM injection occurs

#### Scenario: Plugin list failure is explicit, not blank
- **WHEN** `GET /v1/plugins` fails at the network level or with an error envelope
- **THEN** the Plugins view shows the classified failure state with a retry control, never a blank screen
