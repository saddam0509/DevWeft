# Spec Delta: cli

## ADDED Requirements

### Requirement: Honest draft label in human task output

Human output of `devweft task plan` and `devweft task list` SHALL show the `draft` state as "draft (not yet scheduled)", because the scheduler promotes drafts to `ready` on its next tick. JSON output SHALL keep the raw state. (R-K12 F1)

#### Scenario: Freshly planned task
- **WHEN** a task is planned and listed before the scheduler tick
- **THEN** the human line reads "draft (not yet scheduled)" and the JSON status is `draft`
