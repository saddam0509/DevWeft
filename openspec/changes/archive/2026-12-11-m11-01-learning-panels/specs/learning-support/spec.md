## MODIFIED Requirements

### Requirement: Learning aids appear on the web UI and the TUI

Enabled learning aids and generated labels SHALL be presented through the existing web UI (capability `web-ui`) and TUI (capability `tui`) views, with no separate learning surface and no feature locked to one surface; both surfaces SHALL read the same learning routes already exposed by the controller. (DW-003, DW-021; ADR-019, ADR-020, ADR-041)

#### Scenario: Same labelled explanation on both surfaces

- **WHEN** a stored explanation exists for a completed task, shown once in the web UI and once in the TUI
- **THEN** both presentations carry the generated label and the same task and diff link

#### Scenario: Non-model aids appear without a model on both surfaces

- **WHEN** no model is eligible and a Git action and a failed check are viewed in the web UI and then the TUI
- **THEN** the command equivalent and the checklist offer appear on both surfaces

#### Scenario: Learning off hides aids on both surfaces

- **WHEN** the effective learning layer is off
- **THEN** neither the web UI nor the TUI shows explanation labels, Git command aids or debug checklists from the learning routes
