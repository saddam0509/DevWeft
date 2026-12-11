## Why

The live Cursor-to-Codex cooperative transfer succeeded at epoch 6. Automatic recovery still only checks Claude for handback, and the planner treats no-architect as terminal. Historical quota output, false idle status and undelivered activation can strand leadership.

## What Changes

- Recover the highest-priority verified available architect in Claude, Codex, Cursor/Grok order.
- Bind explicit checkpoint acknowledgement and fresh target verification to the transfer.
- Track bounded recovery and activation delivery by session and epoch.

## Capabilities

### Modified Capabilities

- `development-architect-lease` gains automatic recovery and handback coverage.

## Impact

Watchdog planner, Agent Manager observation and delivery adapters, isolated tests and ADR-040. Native Grok session migration and account changes are separate. No new dependencies, spending, settings changes or live fault injection in this slice. Owner mandate authorises the ADR-040 behaviour change.

## Traceability

DW-011, DW-022, ADR-036, ADR-039, ADR-040. GitHub issue none yet. EXECUTION.md leadership continuity and quota recovery scenarios.
