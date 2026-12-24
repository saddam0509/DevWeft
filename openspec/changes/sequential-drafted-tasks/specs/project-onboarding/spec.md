## ADDED Requirements

### Requirement: A new project starts with a starter .gitignore
"Start a new project here" SHALL write a `.gitignore` listing common build artefacts in the first commit when the folder has none, and registering an existing repository SHALL NOT write one. (DW-014; ADR-022)

#### Scenario: New project ignores build artefacts
- **WHEN** a project is created with "Start a new project here" in an empty folder
- **THEN** its first commit contains a `.gitignore` that ignores `__pycache__/` and `node_modules/`

#### Scenario: Existing repository is untouched
- **WHEN** an existing repository is registered
- **THEN** no `.gitignore` is written or changed
