# Proposal: project-open-and-workspace-resume

## Problem
Today, opening an existing repository requires typing a raw absolute path into a plain text field in the Web UI (`packages/web/src/shell.tsx`), and the TUI has no open/add-project flow at all. There is no directory browser, no scanner for existing Git/OpenSpec repos, no "recent workspaces / resume work" list, and no mid-project entry flow (import existing BRS/PRD, OpenSpec change, or backlog).

## Traceability
- **PRD:** DW-003, DW-004, DW-014, DW-015, DW-021
- **ADRs:** ADR-017, ADR-018, ADR-019, ADR-020, ADR-023
- **GitHub issue:** none yet
- **EXECUTION.md scenarios:** project onboarding and multi-project switching
- **Evidence:** `docs/research/product-ux-benchmark-2026-12.md`, `docs/research/evidence/windows-live-ux-audit-2026-12-21/REPORT.md` (WIN-08, WIN-09)

## Out of scope
- Cloud repo cloning with tokens or automatic merges to `main`.

## Owner approval required
- None (local-only, zero new dependencies, zero spend).
