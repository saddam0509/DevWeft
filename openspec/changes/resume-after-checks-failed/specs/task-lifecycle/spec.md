## ADDED Requirements

### Requirement: Resume after failed checks
A person with operate scope SHALL be able to resume a task blocked with `checks-failed`, returning the same task to `ready` on its existing branch and checkout with a fresh check failure count, after stopping any live worker and releasing its lease (DW-010, DW-024, ADR-017).

#### Scenario: Resume keeps the work
- **WHEN** a person resumes a task blocked with `checks-failed` that has committed work and a dependent task
- **THEN** the same task is `ready`, its commits are still in its checkout, the dependent task is unchanged and the earlier run records remain

#### Scenario: Fresh failure count
- **WHEN** the first check run after a resume fails
- **THEN** the failure goes back to the worker and the task stays `running` until the third failure since the resume

#### Scenario: Old worker still alive
- **WHEN** a person resumes while the blocked attempt's worker is still running
- **THEN** that worker is stopped and its lease released before the task becomes `ready`

#### Scenario: Next worker learns what failed
- **WHEN** a person resumes with an optional note
- **THEN** the next attempt's prompt contains the failed check names and that note

#### Scenario: Resumed twice
- **WHEN** two resume requests arrive for the same blocked task
- **THEN** one succeeds and the other is refused with 409

#### Scenario: Note too long
- **WHEN** the note is longer than 1000 characters
- **THEN** the request is refused with 400 and the task stays blocked

#### Scenario: Read-only session
- **WHEN** a read-only session sends the resume request
- **THEN** it is refused with 403 and the task stays blocked
