# Spec Delta

## ADDED Requirements

### Requirement: Integration mode choice in the web UI
The registration form and Settings SHALL replace the auto-integrate checkbox with a choice of "Manual", "After my review" and "Fully automatic", defaulting to Manual. Choosing Fully automatic SHALL explain what it does and that the target branch stays manual. (DW-003, DW-014; ADR-019, ADR-028)

#### Scenario: Create in full mode
- **WHEN** a person chooses Fully automatic and registers the project
- **THEN** the project is in `full` mode and the UI points to Automatic checks to confirm them

#### Scenario: Unavailable
- **WHEN** `full` is unavailable on this host
- **THEN** that choice is disabled and the reason is shown

#### Scenario: Waiting for checks
- **WHEN** a project is in `full` mode with no confirmed checks
- **THEN** Settings says tasks still go to human review until checks are confirmed

### Requirement: Automatic review status in the web UI
The task page and Reviews SHALL show that an automatic review is running, why a task fell back, or that it was reviewed automatically. Unfinished tasks SHALL offer "Always review this task myself". The merge confirmation SHALL mark automatically reviewed tasks. (DW-003, DW-024; ADR-019)

#### Scenario: Fallback reason
- **WHEN** a task fell back on a protected path
- **THEN** the UI names the path and offers the usual review actions

#### Scenario: Opt out
- **WHEN** a person selects "Always review this task myself"
- **THEN** the task shows that it needs human review

#### Scenario: Merge confirmation
- **WHEN** the preview includes automatically reviewed tasks
- **THEN** the confirmation lists them as reviewed automatically
