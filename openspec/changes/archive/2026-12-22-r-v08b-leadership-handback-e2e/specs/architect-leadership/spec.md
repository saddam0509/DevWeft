## ADDED Requirements

### Requirement: Leadership handback is proven end-to-end

A real `devweft serve` with two architect candidates and a stand-in agent SHALL show a provider stop transferring leadership to the deputy with a higher token, no reclaim by the recovered primary inside the minimum hold, and a `succession` handback with a higher token after it, while the stopped task resumes on the deputy (F02, F05, M03).

#### Scenario: Stop transfers leadership (F02)

- **WHEN** the primary's account is paused by a limit line during a task
- **THEN** `leadership.transferred` names primary to deputy with reason `limit-paused` and `leader show --json` reports the deputy with a higher token

#### Scenario: Handback after reset and hold (F05)

- **WHEN** the reset passes before the minimum hold expires
- **THEN** the deputy keeps leadership until the hold expires, then a `succession` transfer returns it to the primary with a higher token

#### Scenario: Combined journey loses no task (M03)

- **WHEN** one run goes through stop, transfer, reset and handback
- **THEN** the event trail is ordered stop, transfer, handback and the task reaches `awaiting-review` from an attempt on the deputy

### Requirement: Failover launches the leased candidate's own model

When a task is leased to a candidate with an account, dispatch SHALL launch that candidate's provider and model, matching the full lease owner `provider/model/account`, and SHALL NOT fall back to the first candidate. (DW-010; ADR-040)

#### Scenario: Retry after a provider stop runs on the deputy

- **WHEN** the primary's account is limit-paused and the retry is leased to the deputy `openai/gpt-5-mini/codex-main`
- **THEN** the stand-in is launched with the deputy's model, and the task reaches the review queue
