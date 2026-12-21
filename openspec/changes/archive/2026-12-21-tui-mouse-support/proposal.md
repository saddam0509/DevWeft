# Proposal: tui-mouse-support

## Problem
`packages/devweft/src/tui/app.ts` only handles keyboard input (`useInput`, `usePaste`). Mouse clicks, view-tab clicks, task selection, and scroll-wheel navigation do not work in Windows Terminal, PowerShell, or POSIX terminals — falling well short of OpenCode's OpenTUI UX.

## Traceability
- **PRD:** DW-002, DW-003, DW-021
- **ADRs:** ADR-020, ADR-023
- **GitHub issue:** none yet
- **EXECUTION.md scenarios:** TUI interactive PTY verification
- **Evidence:** `docs/research/product-ux-benchmark-2026-12.md`, `docs/research/evidence/windows-live-ux-audit-2026-12-21/REPORT.md` (WIN-10)

## Out of scope
- Removing any keyboard binding (full keyboard-only parity remains mandatory per `openspec/specs/tui/spec.md`).

## Owner approval required
- None (zero new dependencies; pure ANSI SGR mouse parser + cleanup).
