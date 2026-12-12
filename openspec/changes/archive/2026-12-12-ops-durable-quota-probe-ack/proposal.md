# Proposal

## Why

The existing `development-architect-lease` specification (ADR-040) does not explicitly incorporate the durable quota-reset and probe-acknowledgement logic implemented in the watchdog (57f1886). This reconciliation is needed to ensure the specification remains the authoritative source for the watchdog's deterministic recovery and failover behavior.

## What Changes

- **Modified Capabilities**: Updates the `development-architect-lease` specification to include the technical details of durable quota-reset recovery, bounded availability probes, and correlated probe acknowledgements.
- **Requirement Refinement**: Explicitly defines the "unavailability" lifecycle (classification -> probe -> ack -> recovery) to ensure future implementations match the 57f1886 baseline.

## Capabilities

### Modified Capabilities
- `development-architect-lease`: Updates handover, failover, and recovery requirements to include durable quota-reset evidence and correlated probe acknowledgements.

## Impact

- **Code**: `scripts/ops/devweft_watchdog.py` (reconciliation only; behavior is already implemented in 57f1886).
- **Docs**: `openspec/specs/development-architect-lease/spec.md`.
- **Systems**: Watchdog decision logic for leader handback and recovery.

## Traceability

- **PRD ids**: DW-010 (Durable recovery and leadership handover)
- **ADR ids**: ADR-039, ADR-040
- **GitHub issue**: none yet
- **EXECUTION.md scenarios affected**: 
  - Quota reset recovery
  - Probe-based availability verification
  - Handback readiness with fresh target validation

## Out of Scope

- Implementation of new watchdog features or any changes to the 57f1886 baseline.
- Changes to the Agent Manager core or task queue semantics.
- Modification of any other specification or capability.

## Owner Approval Required

- None (purely reconciliatory/documentation change).
