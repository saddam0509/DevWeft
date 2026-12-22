## ADDED Requirements

### Requirement: Task review needs an explicit verdict

`devweft task review <id>` SHALL require `--verdict pass` or `--verdict fail`. A missing or unknown verdict SHALL be a usage error (exit 2) naming the flag, and SHALL post nothing to the controller.

#### Scenario: Bare review

- **WHEN** the owner runs `devweft task review t1` with no `--verdict`
- **THEN** the CLI exits 2 with `task review needs --verdict pass|fail` and the task's status is unchanged

#### Scenario: Explicit pass

- **WHEN** the owner runs `devweft task review t1 --verdict pass` on an `awaiting-review` task
- **THEN** the task becomes `reviewed`
