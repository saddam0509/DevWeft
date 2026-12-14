# tui-views Specification

## Purpose
All 8 TUI views (Overview, Tasks, Agents, Providers, Review, Activity, Setup, Settings) — each displays its correct content and is switchable by keys 1–8.

## Requirements

### Requirement: Views Overview and Tasks

View 1 (Overview) SHALL show the architect session feed with task-scoped entries and a NEXT ACTION line. View 2 (Tasks) SHALL show the task table. (DW-003, DW-024; ADR-020)

#### Scenario: Overview shows architect feed
- **WHEN** the user switches to Overview (key `1`)
- **THEN** the main area shows `[task X]` entries and a NEXT ACTION line

#### Scenario: Tasks shows the table
- **WHEN** the user switches to Tasks (key `2`)
- **THEN** the main area shows the task table with id, title, state, and age columns

### Requirement: Views Agents and Providers

View 3 (Agents) SHALL list active/standby/archived workers with model, elapsed, and last activity. View 4 (Providers) SHALL show status, reset date/time (local + UTC), next check, source, and verification age. (DW-003, DW-024; ADR-020)

#### Scenario: Agents list fields
- **WHEN** the user switches to Agents (key `3`) and workers exist
- **THEN** each worker row shows model, elapsed time, and last activity

#### Scenario: Providers reset times
- **WHEN** the user switches to Providers (key `4`)
- **THEN** each provider row shows status, reset time with both local and UTC representations, and verification age

### Requirement: Views Review and Activity

View 5 (Review) SHALL list awaiting-review tasks with per-file/hunk diff navigation (`n`/`p` hunk, `]`/`[` file) using the existing diff API. View 6 (Activity) SHALL show the events log, searchable. (DW-003, DW-024; ADR-020)

#### Scenario: Review hunk navigation
- **WHEN** a task is awaiting review and the user presses `r` in navigation mode
- **THEN** the Review view shows the task and `n`/`p` move between hunks, `]`/`[` between files

#### Scenario: Activity search
- **WHEN** the user switches to Activity (key `6`) and presses `/`
- **THEN** a search prompt filters the events log by text

### Requirement: Views Setup and Settings

View 7 (Setup) SHALL show discovery/doctor results. View 8 (Settings) SHALL show read-only config paths and theme. (DW-003, DW-024; ADR-020)

#### Scenario: Setup shows doctor results
- **WHEN** the user switches to Setup (key `7`)
- **THEN** the main area shows discovery checks and their results

#### Scenario: Settings is read-only
- **WHEN** the user switches to Settings (key `8`)
- **THEN** config paths and the current theme are shown with no edit controls
