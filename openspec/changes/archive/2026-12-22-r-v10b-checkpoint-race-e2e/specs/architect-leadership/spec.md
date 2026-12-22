## ADDED Requirements

### Requirement: Committed work survives a provider stop

A real `devweft serve` with a stand-in agent SHALL record one `provider-stop-detected`, pause the account until the named reset, and keep the agent's commit exactly once on the task branch, also after a retry (acceptance F07).

#### Scenario: Stop after a commit

- **WHEN** the agent commits, prints a limit line, and the task is retried
- **THEN** the commit exists exactly once on the task branch and not on the default branch

### Requirement: Concurrent leader writes keep one fenced holder

`leader set` processes running concurrently with a provider-stop failover SHALL each exit 0 or 3, and SHALL leave exactly one holder carrying the highest issued token, with strictly increasing transfer tokens (acceptance F08).

#### Scenario: Writers race the failover

- **WHEN** concurrent `leader set` commands run while the leader's account becomes limit-paused
- **THEN** leadership transfers to the eligible candidate and `leader show` names it with the highest token
