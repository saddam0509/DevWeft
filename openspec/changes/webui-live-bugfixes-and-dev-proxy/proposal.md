# Proposal: webui-live-bugfixes-and-dev-proxy

## Problem
Our 2026-12-21 live Windows audit (`docs/research/evidence/windows-live-ux-audit-2026-12-21/REPORT.md`) reproduced four P0/P1 bugs causing Web UI crashes and wrong readings:
1. `packages/web/src/providers-hub.tsx:75` throws `TypeError: t.value.map is not a function` because `listVaultKeys()` returns `{ rows, total }`.
2. `packages/web/src/provider-agent-dialogs.tsx:127` passes `keys.value` (`PageResult`) to `setVaultKeys(VaultKeyView[])`, crashing Add/Edit Provider and Agent dialogs.
3. `packages/web/src/projects-agents-pages.tsx:89` stores `PageResult<TaskSummary>` where `TaskSummary[]` is expected; line 257 reads `toast` before declaration.
4. `scripts/typecheck.ts` never checks `packages/web/tsconfig.json`, allowing all three bugs to pass green CI/local checks.
5. `GET /v1/setup/discovery` returns `{ cpuCores: 0, memoryGb: 0, gpu: null, recommendedWorkers: 0 }` on Windows because `serve.ts` runs `scan(false)` before `refreshDiscoveryDevice()`.
6. Discovery returns extensionless POSIX npm shims on Windows (`version: null`) and `listing.ts` triggers Node `DEP0190`.
7. `packages/web/vite.config.ts` has no `/v1` proxy, so running Vite directly breaks every API request.

## Traceability
- **PRD:** DW-002, DW-003, DW-005, DW-016, DW-024
- **ADRs:** ADR-016, ADR-018, ADR-019, ADR-023
- **GitHub issue:** none yet
- **EXECUTION.md scenarios:** local dashboard smoke and Windows host checks
- **Evidence:** `docs/research/evidence/windows-live-ux-audit-2026-12-21/REPORT.md`

## Out of scope
- New project-opening UI, onboarding redesign, TUI mouse, AI chat, or deploy workflow (separate changes).

## Owner approval required
- None (bug fixes, zero new dependencies, zero spend).
