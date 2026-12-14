# Spec Delta: tui

## Purpose

The TUI consumes the same paginated lists and global search as the Web UI — one shared model, two renderers (UF-14, owner decision 4).

## ADDED Requirements

### Requirement: Global search over the shared endpoint

Pressing `/` SHALL open global search over the shared `GET /v1/search` endpoint (tasks, specs/changes, project files, agents, providers), grouped by kind with the same project scoping and caps (default 20, maximum 50 per kind) as the Web UI; `f` SHALL filter the current list; Enter on a task result SHALL open its detail, and no search SHALL fabricate results when the endpoint is unavailable (the refusal renders verbatim). (UF-09, UF-14; DW-003; ADR-018, ADR-020, ADR-025).

#### Scenario: Slash searches across kinds
- **WHEN** the user presses `/` and types a term matching a task and a provider
- **THEN** grouped results appear and Enter on the task result opens task detail

#### Scenario: Endpoint absent renders the refusal
- **WHEN** `/v1/search` answers 501 (seam unwired)
- **THEN** the search overlay shows the refusal verbatim and no fabricated rows

### Requirement: TUI lists consume the paginated contract

TUI list panes SHALL consume the shared paginated contract (`{ rows, total }`) with explicit page indicators; moving past the loaded page SHALL fetch the next server page, and the footer total SHALL match the server count. (UF-05, UF-14; DW-003; ADR-018, ADR-020).

#### Scenario: Board page turn fetches the next page
- **WHEN** the task board holds more rows than one page and the user pages down
- **THEN** the next server page renders and the indicator shows the new page of the server total
