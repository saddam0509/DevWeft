## ADDED Requirements

### Requirement: Learning labels in existing TUI panes

When the learning layer is on, the TUI SHALL present the same labelled explanations and non-model aids returned by the learning routes inside existing panes (task detail, log or failure context), without adding a dedicated learning-only screen and without exceeding ADR-020 bounded view memory. (DW-003, DW-021; ADR-020, ADR-041)

#### Scenario: Explanation line in task detail

- **WHEN** learning is on and an explanation exists for the selected task
- **THEN** the task detail pane shows the generated label and task/diff reference

#### Scenario: Git and checklist aids in context

- **WHEN** learning is on and the user views a Git action or failed check in the TUI
- **THEN** the command equivalent or checklist appears in the existing context pane

#### Scenario: Learning off omits TUI learning lines

- **WHEN** the effective learning layer is off
- **THEN** the TUI shows no learning labels from those routes
