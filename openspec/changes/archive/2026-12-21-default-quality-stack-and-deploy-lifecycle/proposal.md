# Proposal: default-quality-stack-and-deploy-lifecycle

## Problem
Even when a user's project is planned in DevWeft, worker prompts do not automatically enforce the repo's default engineering stack (OpenSpec + Graphify + Ponytail + approved task-specific skills) across every provider. And after `awaiting-review` / human git merge, DevWeft offers no guided **Run → Test → Preview → Human-approved Deploy** checklist/workflow inside the same app.

## Traceability
- **PRD:** DW-008, DW-009, DW-012, DW-013, DW-014, DW-022, DW-023
- **ADRs:** ADR-028, ADR-036, ADR-037, ADR-042
- **GitHub issue:** none yet
- **EXECUTION.md scenarios:** worker contract compliance and human-gated release flow
- **Evidence:** `docs/research/product-ux-benchmark-2026-12.md`

## Out of scope
- Automatic protected-branch merges or unapproved production deployments (`DW-009`, `DW-023`).
- Modifying global OpenCode/Claude/Codex/OmniRoute configs (`ADR-037`).

## Owner approval required
- None (prompt builder + project lifecycle panel; zero new dependencies, zero spend).
