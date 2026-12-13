# Spec Delta: tui

## ADDED Requirements

### Requirement: Per-task next action in the detail column

When a task is selected, the TUI detail column SHALL show a next action derived from that task's state (for example ready: waiting for an eligible runner; awaiting-review: review the diff, then approve or reject; failed: retry or inspect the log). The project-level next action SHALL remain in the overview. (R-K12 F5)

#### Scenario: Selected failed task
- **WHEN** a failed task is selected among ready tasks
- **THEN** the detail column next action reads "retry or inspect the log"

### Requirement: Failed count stays visible in the header

The TUI header SHALL keep the failed count visible at every width that shows counts, dropping the done, review and running counts first. (R-K12 F7)

#### Scenario: 100 columns
- **WHEN** the header is rendered at 100 columns with a failed task
- **THEN** it contains the failed count
