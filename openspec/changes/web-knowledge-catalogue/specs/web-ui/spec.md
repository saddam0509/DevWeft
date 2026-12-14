# web-ui Delta

## ADDED Requirements

### Requirement: Knowledge search view (DW-013, ADR-025)
The Knowledge area's Search tab SHALL search the selected project's index with a query box and kind filter, and SHALL list file path, kind, score and snippet with the query match highlighted as inert text. On 501/503 index-unavailable it SHALL show "no index yet" with the next action; an empty result set SHALL be an explicit state; Enter SHALL search and arrow keys SHALL move the selected result.

#### Scenario: Search returns highlighted results
- **WHEN** the user enters a query and presses Enter
- **THEN** results list path, kind and snippet with the match wrapped in `<mark>` and no raw HTML from snippets

#### Scenario: No index yet state
- **WHEN** the search route answers 501 or 503 knowledge-unavailable
- **THEN** the view shows "no index yet" with the CLI sync next action, not a blank or error-only panel

### Requirement: Skill registry lifecycle (DW-012, ADR-024)
The Skills view SHALL show the registry table (name, digest pin, origin, licence, state, approver) and per-agent skill paths; each row SHALL offer only the commands its state allows (verify, revoke, rollback to another approved digest, activate for the active entry, promote/approve-promote from intakes, mark-path-verified), each behind a confirm explaining its effect, single-flighted, with server refusals shown verbatim.

#### Scenario: Command matrix by state
- **WHEN** a registry row is revoked, inactive or active
- **THEN** revoke is offered only when not revoked, rollback only when another approved digest exists, activate only for the active entry

#### Scenario: Confirm before send
- **WHEN** the user clicks a registry command
- **THEN** an inline confirm names the skill, digest and effect, and only Confirm sends the POST

### Requirement: Model catalogue and overlay (DW-005, DW-021, ADR-021)
The Providers area's Models tab SHALL list catalogue models with provider, model, price class (unknown price shown as paid), eligibility with reasons, tool support, source and snapshot age; it SHALL offer free-only and eligible-only filters, a refresh action, and an overlay-entry form validated inline against the overlay contract before posting with an explicit reviewed-evidence confirmation.

#### Scenario: Unknown price reads as paid
- **WHEN** a model has no stated cost or a partial cost
- **THEN** its price class reads "paid (unknown price)" and the free-only filter excludes it

#### Scenario: Overlay validation is inline
- **WHEN** the overlay form has an invalid access class, negative cost or empty evidence
- **THEN** the field error is shown inline and no request is sent
