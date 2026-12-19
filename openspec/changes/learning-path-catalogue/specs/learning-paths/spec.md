# learning-path-catalogue delta

## ADDED Requirements

### Requirement: Named learning paths compose over shared packs and skills

The system SHALL ship a bounded catalogue of named learning paths, each a reference graph
of pack ids, versions and skill ids with a title and focus, sharing one immutable pack
record when two paths pin the same exact version. A path SHALL NOT copy pack bodies,
grant permissions, widen spend or delete learner progress on selection. (DW-026, DW-025;
EDU-21, EDU-26; AC-21; ADR-013.)

#### Scenario: Catalogue lists every built-in path honestly

- **WHEN** a user opens the learning-path catalogue
- **THEN** each path shows its title, skill ids, referenced packs and an honest
  availability label (installed, missing locally, planned), and no pack is downloaded

#### Scenario: Unknown pack is reported, never fetched

- **WHEN** a listed path references a pack that is not installed locally
- **THEN** the path is shown with the missing pack named and stays readable

#### Scenario: Switching path keeps progress

- **WHEN** a learner selects another path while enrolled in a mission
- **THEN** only the learner goal changes and instances, evidence and progress stay intact

### Requirement: Goal selection writes only the learner goal record

Selecting a learning path SHALL write only the learner-owned goal record (the goal-only
career-paths selection record, `GET/POST /v1/learning/goal`); it SHALL NOT change mission
progress, evidence, instances, installer state or download packs. The TUI Learn view and
the non-TTY `tui --mission` output SHALL list the catalogue with the saved goal marked
and honest availability.

#### Scenario: Selecting a path updates the durable goal

- **WHEN** a learner selects a path in the Web Learn panel or the TUI Learn view
- **THEN** the goal record stores that path id and a later read returns it, even after a restart

#### Scenario: Switching goal keeps mission progress

- **WHEN** mission chapters are completed under one path and the learner switches to another
- **THEN** the mission snapshot, enrolment and evidence are unchanged and only the goal moved

#### Scenario: TUI and non-TTY list the catalogue honestly

- **WHEN** a learner opens the TUI Learn view or runs the non-TTY `tui --mission` output
- **THEN** every path is listed with its availability label, the saved goal is marked, and an unavailable catalogue is named instead of invented
