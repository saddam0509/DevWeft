# Tasks: presentation-surfaces

Documentation-only change (M0 Point 3 batch 3, issue #10). No code tasks; checks below prove the specs/design satisfy the proposal's acceptance criteria 1–6.

## 1. Traceability checks

- [x] 1.1 Verify every requirement in `specs/cli/spec.md`, `specs/tui/spec.md`, `specs/web-ui/spec.md` cites at least one PRD id (DW-003, DW-021, DW-022, DW-024) or ADR id (ADR-018, ADR-019, ADR-020, ADR-027) — check: grep each `### Requirement:` block for `DW-0` or `ADR-0`
- [x] 1.2 Verify requirement descriptions are ≤500 characters and split where longer — check: `openspec validate presentation-surfaces --strict` reports no over-length warnings
- [x] 1.3 Verify failure-state coverage in every spec: controller unreachable, not admitted, non-TTY (cli/tui), flood of output, malicious Markdown/diagram (web-ui) — check: scenario names grep-matched against proposal acceptance criteria 1–3

## 2. Acceptance criteria 1–6 (proposal)

- [x] 2.1 Criterion 1 — CLI scenarios exist for `--json` shape, every exit code (`0,1,2,3,4`), `logs -f` resume after restart, non-TTY fallback — check: requirement names in `specs/cli/spec.md` mapped in the handover report
- [x] 2.2 Criterion 2 — TUI scenarios exist for bounded pane under flood, resize, keyboard-only use, bracketed paste — check: requirement names in `specs/tui/spec.md` mapped in the handover report
- [x] 2.3 Criterion 3 — Web UI scenarios exist for blocked CSP violation, inert `<script>`/raw HTML Markdown, non-executing Mermaid, responsive 100k-line log, unscoped approval refused with envelope — check: requirement names in `specs/web-ui/spec.md` mapped in the handover report
- [x] 2.4 Criterion 4 — Accessibility scenarios exist for landmarks, labels, live regions, keyboard paths — check: "Accessibility baseline" requirement scenarios in `specs/web-ui/spec.md`
- [x] 2.5 Criterion 5 — The three shared contracts appear verbatim in `design.md` — check: diff the "Shared contracts" bullets against `proposal.md` lines 44–46
- [x] 2.6 Criterion 6 — `openspec validate presentation-surfaces --strict` passes — check: command output recorded in the handover report (exit 0, no errors/warnings)

## 3. Design completeness checks

- [x] 3.1 Verify `design.md` contains the view-to-endpoint table (9 web views) and command-to-endpoint table (7 CLI commands), each referencing `client-api` by name without redefining it — check: table headers present, no `client-api` spec file created under `specs/`
- [x] 3.2 Verify feature libraries (Markdown, Mermaid, diff viewer, virtualisation) are listed only as M1 open questions, with none chosen — check: "Open questions" section of `design.md`; grep for a chosen library name outside questions returns nothing normative
- [x] 3.3 Verify scope guard: only files under `openspec/changes/presentation-surfaces/` changed; proposal scope and Shared contracts untouched — check: `git status --short` shows only `specs/`, `design.md`, `tasks.md` additions

## 4. Validation and handover

- [x] 4.1 Run `openspec validate presentation-surfaces --strict` in the worktree and record output — check: exit code 0
- [ ] 4.2 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration — check: architect confirms at review/integration (not done by this worker)
