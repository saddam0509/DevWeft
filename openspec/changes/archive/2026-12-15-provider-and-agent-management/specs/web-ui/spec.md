# web-ui Specification

## MODIFIED Requirements

### Requirement: Providers hub combines discovery and overlay with health and tests

The Providers hub SHALL list gateways and local servers from discovery with health (reachable/unreachable/unknown) and needs-key badges, reviewed-overlay providers from `GET /v1/overlay`, a per-provider Test button (`POST /v1/providers/:id/test`), registered provider and agent records from `GET /v1/providers` and `GET /v1/agents`, and a link to the Vault section; unknown values SHALL render as honest unknowns, never guesses. (DW-003, DW-006; ADR-041; UF-07, UF-08)

#### Scenario: Hub rows carry health, needs-key and overlay badges
- **WHEN** the hub loads discovery and overlay
- **THEN** each provider row shows its reachable/needs-key state with icon plus label, and a provider with a matching overlay row is badged reviewed

#### Scenario: Per-provider Test reports the server outcome
- **WHEN** a user activates Test on a hub row
- **THEN** exactly one test POST is sent for that provider and the ok/rejected/unreachable outcome is shown on the row

#### Scenario: Hub empty and error states are contextual
- **WHEN** discovery is empty, unreachable, or refused admission
- **THEN** the hub shows the contextual empty state (with the `devweft setup detect` hint), the classified failure message, or the not-admitted state — never a blank panel

#### Scenario: Registered records render beside discovered rows

- **WHEN** registered providers and agents exist alongside discovered gateways
- **THEN** each registered record shows kind, enabled state (icon plus label) and its probe health, and discovered rows are unchanged

### Requirement: Vault mutations never echo a secret

Add, verify, remove, export and import SHALL send exactly one request each through the existing `/v1/` routes (secret and passphrase only in password fields and POST bodies, cleared after send), remove SHALL require confirmation, export/import SHALL require the passphrase field, and no secret or bundle content SHALL be echoed except the export bundle text for saving; a provider created with a key SHALL store only the returned key id. (DW-006, DW-022; ADR-041, ADR-018; UF-07).

#### Scenario: Add sends the secret once and shows last-4 only
- **WHEN** a scoped user submits the add form with a password-field secret
- **THEN** exactly one `POST /v1/vault/keys` carries the secret in its body, the field clears, and the list shows only the returned fingerprint

#### Scenario: Verify sends the key command without a secret
- **WHEN** a scoped user activates Verify on a key
- **THEN** exactly one `POST /v1/vault/keys/:id/commands` with `{command:'verify'}` is sent and the returned result detail is shown

#### Scenario: Remove requires confirmation before DELETE
- **WHEN** a scoped user activates Remove on a key
- **THEN** a confirmation naming the key is shown first, and confirming sends exactly one `DELETE /v1/vault/keys/:id`

#### Scenario: Export requires the passphrase and shows the bundle
- **WHEN** a scoped user submits export with a passphrase
- **THEN** exactly one `POST /v1/vault/export` is sent and only the returned bundle text is shown for saving

#### Scenario: Unscoped session sees the vault read-only
- **WHEN** the session lacks `local` scope
- **THEN** no add, verify, remove, export or import control is rendered and no vault mutation is sent

#### Scenario: Provider creation stores a key id, never the secret

- **WHEN** a human creates a provider in the dialog with a password-field key
- **THEN** exactly one vault POST carries the secret, the field clears, and the provider record holds only the returned key id

## ADDED Requirements

### Requirement: Provider and agent create and edit happen in a modal dialog

Creating or editing a provider or agent SHALL happen in a focus-trapped modal dialog with labelled fields, inline validation mirroring the API rules, ESC/cancel leaving no partial record, and focus returned to the invoking control; no create form SHALL be inline in the list. (UF-03, UF-07, UF-08; DW-003, DW-021; ADR-019)

#### Scenario: Cancel leaves nothing behind

- **WHEN** a user cancels the create dialog after typing a provider name and base URL
- **THEN** no POST is sent, the list is unchanged, and focus is back on the Add control

#### Scenario: Validation mirrors the server rule

- **WHEN** a custom-provider dialog is submitted without a base URL
- **THEN** the field error names the missing base URL and no request is sent

### Requirement: Management controls are wired, named and confirmed

Every provider/agent row control SHALL perform its named action exactly once (test, enable/disable, edit, delete); delete SHALL confirm first naming the record, a `provider-in-use` refusal SHALL offer reassignment to an enabled provider, and no rendered control SHALL be a placeholder. (UF-06, UF-07, UF-08; DW-022; ADR-019)

#### Scenario: Disable names the new state

- **WHEN** a human activates Disable on an enabled provider row
- **THEN** exactly one disable POST is sent, the row re-renders Disabled with icon plus label, and no other control changes meaning

#### Scenario: In-use delete offers reassignment

- **WHEN** confirming delete of an in-use provider returns `409 provider-in-use`
- **THEN** the dialog offers a select of enabled providers and retries once with `reassignTo` only on confirmation

### Requirement: Provider and agent lists carry explicit states

The providers and agents lists SHALL render loading (skeleton plus `role="status"` summary), empty (contextual copy with the CLI hint), error (server message with retry) and success views at every width and theme; state SHALL never be colour alone. (UF-07, UF-08; DW-003, DW-021; ADR-019, ADR-041)

#### Scenario: Empty registry is contextual

- **WHEN** both list routes return empty arrays
- **THEN** the view shows contextual empty copy with the Add action and the `devweft providers list` hint, never a blank panel

#### Scenario: Failed list shows the server message with retry

- **WHEN** a list route fails with an error envelope
- **THEN** the view shows the server message and a Retry control that re-issues exactly one GET

### Requirement: Provider dialogs never expose a secret

A provider create/edit dialog SHALL take any key only in a password field forwarded once to `POST /v1/vault/keys`, cleared after send; the record, list and dialogs SHALL show only the returned key id or last-4 fingerprint, never the secret. (UF-07; DW-006, DW-023; ADR-041)

#### Scenario: Key field clears and only the fingerprint renders

- **WHEN** a human saves a key while creating a provider
- **THEN** the field clears immediately, exactly one vault POST is sent, and the row shows only the fingerprint badge

#### Scenario: No secret reaches storage or the DOM

- **WHEN** the dialog is open or after saving
- **THEN** no secret value exists in `localStorage`, the DOM text, or any rendered attribute

### Requirement: Management views are keyboard operable at WCAG 2.2 AA

Provider and agent management SHALL be fully operable by keyboard with visible focus, dialogs trapping and restoring focus, every status carrying icon plus text label, and layout holding at 390, 1024 and 1440 px in both themes under `prefers-reduced-motion`. (UF-06, UF-14; DW-021; ADR-019; brand-guide §05)

#### Scenario: Keyboard-only management path

- **WHEN** a keyboard-only user opens the hub, creates a provider in the dialog, disables it, and closes
- **THEN** every control is reachable and operable with visible focus, and focus returns to the invoking control each time

#### Scenario: State is never colour alone

- **WHEN** a provider is disabled or unreachable
- **THEN** its row shows the state word and symbol beside the colour, in both themes

#### Scenario: Running-on-disabled count is visible

- **WHEN** tasks are still running on a disabled provider
- **THEN** its hub row and the Agents/Providers view show that count as text beside the Disabled state
