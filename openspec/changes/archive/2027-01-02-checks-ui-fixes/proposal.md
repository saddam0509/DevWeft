# Fixes for the automatic checks screens

## Why
A browser check of 0.1.7 (docs/research/evidence/web-checks-visual-2027-01-02.md) found that confirmed checks cannot be turned off in the web UI, long output runs past its card, and the Automatic checks card is cramped.

## What changes
- After every saved check is removed, the card offers **Turn off checks**, which saves an empty list.
- Check output and AI review text wrap inside their card.
- The rows of the Automatic checks card get consistent spacing.

## Traceability
PRD DW-003, DW-024. ADR-019. GitHub issue: none yet. EXECUTION.md scenarios: none affected.

## Out of scope
Adding checks by hand; quoted arguments; any API or store change.

## Owner approval
None required. No new dependency, spend, install or ADR change.
