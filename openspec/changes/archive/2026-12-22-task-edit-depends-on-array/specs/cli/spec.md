## ADDED Requirements

### Requirement: Task edit sends dependencies as a list

`devweft task edit <id> --depends-on <ids>` SHALL send `dependsOn` as an array of the comma-separated task ids, and an empty value SHALL send an empty array that clears the task's dependencies, so the change is never silently dropped.

#### Scenario: Edit adds a dependency

- **WHEN** the owner runs `devweft task edit t1 --depends-on t0`
- **THEN** the lifecycle command body carries `"dependsOn":["t0"]`
