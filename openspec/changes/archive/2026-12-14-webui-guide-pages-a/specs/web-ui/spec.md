## ADDED Requirements

### Requirement: Work, provider and activity pages use the guide's table language
Approvals, Providers and Keys SHALL list items in plain guide tables (muted heads, hairline rows, "ID · title" or name on one line, state as coloured text, quiet 6 px row actions) that scroll inside their wrapper on phones; Keys SHALL never render a secret; Live logs SHALL show mono lines with a muted clock and "No log lines yet. Logs appear here while agents run." when empty.

#### Scenario: Approvals table
- **WHEN** tasks await review and others are reviewed
- **THEN** two Task | State | Updated tables render with Pass review / Fail review and Integrate locally row actions that only open the confirmation

#### Scenario: Providers table
- **WHEN** discovery lists providers
- **THEN** a Provider | Kind | Endpoint | Status | Quota table renders with a Test action per row and a "Manage keys →" link

### Requirement: Tasks state column and review-versus-verified honesty
The Tasks view SHALL label every row's state with symbol and label in the State column and SHALL NOT show a separate status legend;
the task sheet SHALL state that an `awaiting-review` task is implemented and needs a
review pass before it counts as verified, and SHALL state that merging to a protected
branch remains the human's action in Git. Review, integrate and create behaviour SHALL
not change. (DW-003, DW-024, DW-021; ADR-041, ADR-027).

#### Scenario: State column labels every row
- **WHEN** the Tasks view renders tasks
- **THEN** each row's State cell shows its icon and label and no "Status guide" row precedes the table

#### Scenario: Awaiting-review sheet distinguishes implemented from verified
- **WHEN** a task in `awaiting-review` is opened
- **THEN** the sheet says it is implemented and needs review to be verified, and no verified claim is made

## MODIFIED Requirements

### Requirement: Providers and Setup share the control-center components
Provider rows and setup wizard surfaces SHALL use the shared guide styles; health
states SHALL pair symbol with label (Reachable / Needs a key / Not reachable / Reviewed
overlay) and the Quota column SHALL read "unknown" (named "quota — unknown") when no percent exists; setup SHALL gloss
gateway, overlay and lease at first use. Existing test, vault and install behaviour
SHALL NOT change. (DW-006, DW-003, DW-021; ADR-041, ADR-042).

#### Scenario: Unknown quota is labelled, not percentaged
- **WHEN** a provider row has no quota percent
- **THEN** the Quota cell shows "unknown", named "quota — unknown", and no percentage

#### Scenario: Wizard glosses first-use terms
- **WHEN** the setup wizard renders its step copy
- **THEN** gateway, overlay and lease are explained in plain language at first use

## REMOVED Requirements

### Requirement: Tasks legend and review-versus-verified honesty

**Reason**: Owner rejection 2026-12-14 (R-H18): the separate "Status guide" chip row duplicated the State column and broke the brand guide's table language.

**Migration**: "Tasks state column and review-versus-verified honesty" keeps the sheet honesty rules; each row's State cell carries symbol and label.
