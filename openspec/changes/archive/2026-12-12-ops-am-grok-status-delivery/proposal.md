## Why

Agent Manager 0.50.0 registers the Unified CLI host as Cursor, misreads its activity and holds queued messages. Its native Grok integration has already passed working, finished and delivery checks in a disposable session.

## What Changes

Support native Grok as the single tertiary architect, verify migration of the existing local conversation, and preserve the archived Cursor session and its inbox. Use native queued delivery and verify actual delivery.

## Capabilities

### Modified Capabilities

- `development-architect-lease` recognises and supervises the native tertiary integration.

## Impact

Watchdog roster, process and delivery integration, focused tests and operational documentation. No new dependency or spend. The owner must authorise Agent Manager CLI visibility if Grok remains hidden. No database edits, provider changes, cloud reauthentication or deletion.

## Traceability

DW-011, DW-022, ADR-039, ADR-040. GitHub issue none yet. EXECUTION.md leadership continuity and quota recovery.
