## ADDED Requirements

### Requirement: Provider stop detection is proven end-to-end

A real `devweft serve` on a temporary home, driven by a stand-in agent, SHALL record exactly one `provider-stop-detected` event per limit line, mark purchase-offer limit lines `disguised: true` without a `worker-needs-input` event, and pause the account until the named reset (acceptance F02 detection part, F03).

#### Scenario: Provider limit line pauses the account (F02, detection)

- **WHEN** the agent prints a provider-limit line with a reset time
- **THEN** exactly one `provider-stop-detected` event with `disguised: false` is recorded and `account status` shows the account paused until a future reset with source `runner-output:quota-limit`

#### Scenario: Disguised limit line is a stop, never a question (F03)

- **WHEN** the agent prints a limit line that also offers to purchase credits
- **THEN** exactly one `provider-stop-detected` event with `disguised: true` is recorded and no `worker-needs-input` event exists
