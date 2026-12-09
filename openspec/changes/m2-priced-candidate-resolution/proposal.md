## Why

M1-08 implements deterministic eligibility over supplied facts. M2 needs the data boundary that turns catalogue, access and gateway evidence into those facts. A configured provider/model string or an OmniRoute alias does not establish price, task capability or training policy.

## What changes

- Resolve requested model identifiers from the existing catalogue, live listing and reviewed overlay contracts. Keep absence of evidence visible to the existing `eligible()` filter.
- Require complete underlying route evidence for a gateway dispatch in free-only mode. Keep route resolution independent of dispatch and provider calls.

## Traceability

- PRD DW-005, DW-006, DW-011 and DW-023.
- ADR-015 as amended by ADR-038, ADR-021 and ADR-035.
- OpenSpec `provider-catalogue`, `provider-eligibility` and `provider-accounts`.
- EXECUTION.md scenarios 2 and 4. GitHub issue pending architect triage.
- Technical dependency M1-08. Production input needs the M2 catalogue and gateway adapter; this fixture-backed contract can be planned without them.

## Out of scope and approval

Catalogue persistence and refresh, account registration and credentials, live gateway requests, budgeting, scheduler wiring and model calls belong to their own changes. This draft requires architect approval. It requests no install, configuration change or spend.
