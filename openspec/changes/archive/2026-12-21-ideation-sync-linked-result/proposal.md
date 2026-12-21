# Proposal: ideation-sync-linked-result

## Problem
Validate & Sync Tasks reports `noop` when it creates or links controller tasks for a freshly drafted change whose checkboxes already match their draft status. The user cannot tell that real linking work happened.

## Traceability
- **PRD:** DW-022
- **ADRs:** ADR-036
- **GitHub issue:** none
- **EXECUTION.md scenarios:** Idea & Spec sync result

## Out of scope
- Changing specSync's own status contract for direct sync calls.
