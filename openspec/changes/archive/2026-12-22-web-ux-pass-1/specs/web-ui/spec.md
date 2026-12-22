## ADDED Requirements

### Requirement: Metrics and trends are readable

The Overview SHALL show each metric chip's label, value and hint as separate, spaced elements on an even grid, and SHALL draw the 14-day integration trend as bars with a text alternative instead of a raw `date: value` list.

#### Scenario: Overview metrics

- **WHEN** the owner opens Overview
- **THEN** each chip reads label, value, hint with visible separation and the trend renders as one bar per day with an accessible summary

### Requirement: People see readable text, not event codes

Failure reasons, escalation reasons and live log lines SHALL be shown as short human sentences with the task id and time; raw event-kind lists and internal event ids SHALL NOT be shown. Home-directory paths SHALL be shown as `~/…`, and unknown values SHALL use one consistent marker.

#### Scenario: Escalated task

- **WHEN** a task escalated after exits without a report and exhausted retries
- **THEN** the reason reads like "2 attempts ended without a report; retries used up", not a comma list of event kinds

### Requirement: Status panels tell one consistent story

When no architect is available, the architect plan panel SHALL NOT label the empty slot `primary`, SHALL NOT claim the primary is active, and SHALL state the reason once.

#### Scenario: No architect listed

- **WHEN** no architect model is listed
- **THEN** the panel shows a single "No architect model is listed" message with the fix, and no `primary` badge or hand-back claim

### Requirement: Model eligibility in the web matches the scheduler

The Models view SHALL show the eligibility the scheduler would apply, including reviewed-overlay rescue, and a missing catalogue SHALL be a quiet empty state without a console error.

#### Scenario: Overlay-rescued gateway route

- **WHEN** `omniroute/coding-free-fallback` is listed by the reviewed overlay because the gateway answers 401
- **THEN** the Models view shows it eligible with source overlay

### Requirement: The expired-link page uses the product styling

The page shown for a used or expired one-time UI link SHALL use the product's typography and colours and SHALL tell the person to run `devweft ui`.

#### Scenario: Reused link

- **WHEN** a person opens a one-time link a second time
- **THEN** a styled page explains the link expired and shows `devweft ui`
