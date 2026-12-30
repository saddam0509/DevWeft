## ADDED Requirements

### Requirement: Project areas without a project point to Projects
When no project is selected, choosing Tasks, Reviews or Chat SHALL open the Projects page and show a toast saying a project is needed, instead of silently staying on the overview. Overview and Activity keep their no-project views. (DW-003, DW-021; ADR-019)

#### Scenario: Tasks with no project
- **WHEN** no project is registered and the user picks Tasks, Reviews or Chat in the sidebar
- **THEN** the URL becomes `#/projects` and a toast says to add or select a project first

#### Scenario: Tasks with a project
- **WHEN** a project is selected and the user picks Tasks
- **THEN** the URL becomes `#/p/<project>/tasks` and no toast is shown
