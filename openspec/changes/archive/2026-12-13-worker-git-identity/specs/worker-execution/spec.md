## ADDED Requirements

### Requirement: Task attempts commit under a fixed worker identity
The worker environment of a task attempt SHALL set the git author and committer to `DevWeft Worker <worker@devweft.invalid>`, so commits work inside a sandbox that hides the user's git configuration. An account's configured environment MAY override these values. (R-L04)

#### Scenario: Commit without home git configuration
- **WHEN** an agent commits inside L1, where `~/.gitconfig` is hidden
- **THEN** the commit succeeds with author `DevWeft Worker <worker@devweft.invalid>`
