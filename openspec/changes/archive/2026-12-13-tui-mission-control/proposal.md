# Proposal

## Why

Root `DESIGN.md` §08 defines the terminal Target state ("Mission Control"): size-aware layouts (wide ≥120 cols with tree + main + inspector, 80–119 hiding the inspector, <80 single-view with tab navigation), status as glyph+word+colour with an ASCII fallback, finished/integrated work kept out of the active list, and a proposed keymap to "check existing conflicts; maintain actual bindings in Help". The existing TUI (M9-06) already has multi-pane mission control, but its breakpoints are ≥140 wide / 80–139 medium / <80 narrow, help does not list every actual binding (h/l-scroll text mismatch, missing R/p/Tab jumps detail), and unknown/archived semantics are only partly explicit. This change aligns the breakpoints to §08 (wide ≥120, standard 80–119, narrow <80), adopts the non-conflicting §08 keys (`f` focus mode), makes Help list the actual bindings, keeps archived/finished separate, and verifies the result with unit tests at each width plus real PTY transcripts at 140×40, 100×30 and 70×24 (MM-15, workstream I).

## What Changes

- **Size-aware layouts per §08**: wide (≥120 cols) shows tree + detail/inspector + machine/runs; standard (80–119) hides the inspector by default (stacked tree over detail, or the selected tab full-width); narrow (<80) shows a single pane with a tab switcher (`tasks/detail/log/events`). Resize preserves selection, focus, scroll and connection.
- **Verified states only**: unknown values stay `unknown`/`?`/`—` (never fabricated 0%/healthy); status is always glyph + word + colour with an ASCII fallback at narrow widths and under `NO_COLOR`/high-contrast.
- **Archived/finished separation**: integrated/finished tasks (`integrated`, `approved-merge`) render under a separate `Archived` group below active work, never interleaved as active.
- **§08 keymap adoption without breaking bindings**: every existing binding is kept; the only new binding is `f` (toggle focus mode — inspector hidden at wide, single-pane when tabbed). `?` Help lists the actual bindings verbatim; `TUI_KEYS`/`TUI_HELP_LINE` are regenerated from the same source so help/keymap/tests cannot drift.
- **No new colours / dependency**: reuses the integrated `TUI_PALETTE`/`TUI_THEME_PROPS` (R-G01); `NO_COLOR`, 16/256/truecolor (Ink quantisation) and high-contrast themes keep glyph+word legibility.

Out of scope: Web UI/website surfaces (MM-14/MM-16), new views (Overview/Agents/Providers/Review/Setup/Settings as separate screens — the existing panes cover them), mouse support, raw terminal attach, editing `brand.tokens.json`, root `DESIGN.md`, ADRs, status/handover docs, committing/pushing/archiving.

## Capabilities

### New Capabilities

- None. This change refines the existing `tui` capability.

### Modified Capabilities

- `tui`: layout breakpoints change to §08 widths (wide ≥120 / standard 80–119 / narrow <80); adds the focus-mode requirement, archived-group requirement, and the "help lists actual bindings" consistency requirement; modifies the adaptive-layout requirement's thresholds and scenarios (copying all existing scenarios).

## Impact

- Affected files (worker scope): `packages/devweft/src/tui/model.ts`, `packages/devweft/src/tui/app.ts` (only if a focus-mode toggle needs wiring), `packages/devweft/src/tui/index.ts`, `packages/devweft/src/tui/pure.ts`, new test file `packages/devweft/src/tui/mission-control.test.ts`, updates to `model.test.ts`/`app.test.ts` for the moved breakpoint, this change under `openspec/changes/tui-mission-control/`, and PTY evidence under `docs/research/evidence/tui-mission-control-2026-12-13/`.
- No new dependency, no API/contract change, no paid calls. PTY runs use a scratch `DEVWEFT_HOME` and a local loopback `serve` on 127.0.0.1 only.

## Traceability

- **PRD**: DW-003 (terminal-first TUI), DW-021 (keyboard-only operation; accessibility), DW-022 (non-TTY degradation), DW-024 (observability/status legibility).
- **ADR**: ADR-020 (Ink bounded live view), ADR-029 (two-package boundaries; pure surface), ADR-036 (OpenSpec workflow), ADR-041 decision 7 (mission-control UX).
- **MASTER-PROGRAMME**: MM-15 (TUI Mission Control), workstream I, task R-I01.
- **DESIGN.md**: §03 status mapping (glyph+label+colour; unknown never optimistic), §08 proposed layout/keymap, §09 motion (state-driven, reduced-motion), §10 gates (no-colour/plaintext alternative).
- **GitHub issue**: none yet (opened by lead architect at integrate time).
- **EXECUTION.md**: no scenario text changes; existing TUI scenarios are exercised by the new tests/PTY.

## Owner approval

None required. No new dependency, spend, install, protected setting, ADR amendment, or `main` change. ARCHIVED-group and focus-mode semantics stay inside the approved §08 scope.
