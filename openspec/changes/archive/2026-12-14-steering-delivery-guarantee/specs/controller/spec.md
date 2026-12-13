## ADDED Requirements

### Requirement: Completion waits for undelivered owner notes

When a worker calls `task_complete` while its task has undelivered owner notes, the controller SHALL NOT complete the task. It SHALL mark those notes delivered for the attempt, record a `completion-deferred` event, and return the notes in the tool result. A later `task_complete` with no undelivered notes SHALL complete normally. (R-H14; ADR-017)

#### Scenario: Note posted while the worker runs
- **WHEN** a note arrives and the worker calls `task_complete`
- **THEN** the task stays running and the result lists the note

#### Scenario: Second call completes
- **WHEN** the worker calls `task_complete` again with no new notes
- **THEN** the task is queued for review

### Requirement: Retries carry every owner note

The launch prompt SHALL include all owner notes of the task in order, labelling notes already delivered to an earlier attempt "(earlier)", and SHALL instruct the worker to call `task.notes` after major steps and before `task_complete`. Beyond about 8000 characters the newest notes SHALL be kept and "(older notes omitted)" added. (R-H14)

#### Scenario: Retry after a failed attempt
- **WHEN** an attempt that received a note fails and the task retries
- **THEN** the retry prompt contains the note labelled "(earlier)"
