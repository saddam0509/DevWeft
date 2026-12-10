# store Specification

## ADDED Requirements

### Requirement: Project registry rows are stored
The store SHALL keep a `projects` table (id, absolute `repository_path`, `target_branch`, `created_at`) created by the next forward-only migration after version 12, with add/list/get/remove accessors; adding a duplicate id SHALL be refused. (ADR-017; DW-009)

#### Scenario: Project row is added and read back
- **WHEN** a project is added with an id, absolute repository path and target branch
- **THEN** `getProject` returns the row and `listProjects` includes it, in id order

#### Scenario: Duplicate project id is refused
- **WHEN** a project with an existing id is added again
- **THEN** the add is refused and the stored row is unchanged

#### Scenario: Removed project is gone
- **WHEN** a project is removed and the store is reopened
- **THEN** `getProject` returns null and `listProjects` omits it
