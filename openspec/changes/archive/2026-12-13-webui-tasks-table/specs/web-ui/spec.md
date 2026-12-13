## ADDED Requirements

### Requirement: Tasks table follows the brand guide
The Tasks table SHALL show the columns ID, Title, State, Owner, Attempt and Updated with one line per task at 1280px and wider; Title SHALL be truncated with the full text in a `title` attribute, and Owner SHALL come from the current lease owner and read "—" (aria-label "no owner") when none is known, never a guess. (MM-14; DESIGN §06).

#### Scenario: One-line row with owner
- **WHEN** a leased task with a long objective is listed
- **THEN** its row shows the ID, a truncated title, the state chip, the lease owner, the attempt number and the age, with no Model or Role column

#### Scenario: Unowned task
- **WHEN** a task has no current lease
- **THEN** the Owner cell shows "—" labelled "no owner"
