# project-onboarding delta — where a project's files and specs live

## ADDED Requirements

### Requirement: Project files and specs live in the project repository
When planning starts for a project, its files and specs SHALL live in the project repository: `<root>/openspec/changes/[archive/]<change>/` holds one change, a linked task's `specItemId` names its line in that `tasks.md`, and more than the configured untracked-files threshold (default 20) SHALL prompt the user with the informational-only untracked-files explanation. (DW-015, DW-004; ADR-036)

#### Scenario: Changes live under the project openspec tree
- **WHEN** a change is created for a project
- **THEN** it lives at `<root>/openspec/changes/<change>/` (or under `archive/` once archived) and a linked task's `specItemId` names its `tasks.md` line

#### Scenario: Many untracked files prompt the user
- **WHEN** a project has more than the configured threshold (default 20) of files untracked in git
- **THEN** the user is shown the informational-only untracked-files explanation and planning may still proceed
