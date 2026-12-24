## ADDED Requirements

### Requirement: An integration conflict is shown where the person acts
The web Reviews row and task page SHALL show the last refused integration of a task as "Conflicts with ai/integration at <paths>" with "Redo on latest" and "Reject", instead of offering Integrate as if nothing happened. (DW-010; ADR-028)

#### Scenario: Conflicted task shows the conflict and the way out
- **WHEN** a reviewed task's last integration was refused for conflicts
- **THEN** its Reviews row shows the conflicting paths with Redo on latest and Reject
