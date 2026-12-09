# Tasks

## 1. Documentation completeness

- [x] 1.1 Traceability check: every requirement in `specs/worker-execution/spec.md` and `specs/worker-sandbox/spec.md` cites a PRD id (DW-002, DW-009, DW-011, DW-022, DW-023) or ADR id (ADR-014, ADR-016, ADR-021, ADR-022, ADR-023, ADR-030, ADR-033); verify by grep and confirm or fix before review. Files: both spec files.
- [x] 1.2 Requirement-length check: no requirement text exceeds 500 characters (openspec/config.yaml); verify by reading each `### Requirement:` block against its first scenario. Files: both spec files.
- [x] 1.3 Scenario check: every scenario is deterministic WHEN/THEN, testable without model calls, and collectively covers failure states (unavailable L1, stale fencing token, crash, limit signal, unsupported platform). Files: both spec files.
- [x] 1.4 Contract check: `WorkerAdapter` and `SandboxBackend` contracts appear verbatim in `design.md` and match proposal.md's Shared contracts section, plus the exit-reason to task-lifecycle transition mapping table; verify by diffing proposal.md lines 40–42 against design.md. Files: design.md, proposal.md.

## 2. Acceptance criteria (proposal.md)

- [x] 2.1 Criterion 1 — one scenario per level and OS row of ADR-022/023, including "L1 unavailable → reported, L0 offered with its label, never silent" (`worker-sandbox` requirements: L0 always, L1 Linux/macOS, L2 sealed, Windows reduced isolation, unavailable-L1, doctor). Verify each row has a named scenario in `specs/worker-sandbox/spec.md`. Files: specs/worker-sandbox/spec.md.
- [x] 2.2 Criterion 2 — environment allowlist scenarios: unlisted variable absent; account variables present only for the selected account, including across tasks (`worker-execution` requirement "Environment is cleared…"). Verify the three named scenarios exist. Files: specs/worker-execution/spec.md.
- [x] 2.3 Criterion 3 — stop and crash scenarios: whole process tree dies (children, grandchildren, idempotent stop), exit reason maps to the named task-lifecycle transition, checkout and checkpoints kept (requirements "Stop and crash kill…" and "Exit reasons map…"). Verify named scenarios exist. Files: specs/worker-execution/spec.md.
- [x] 2.4 Criterion 4 — an MCP call with a stale fencing token is refused, referencing controller-recovery's stale-writer refusal by name without restating it; verify the "Stale fencing token MCP call is refused" scenario in `specs/worker-execution/spec.md`. Files: specs/worker-execution/spec.md, openspec/specs/controller-recovery/spec.md (read-only reference).
- [x] 2.5 Criterion 6 — run `openspec validate worker-execution-sandbox --strict` and record the output; must pass with no errors or warnings. Files: all artifacts in this change.

## 3. Handover

- [x] 3.1 Documentation-only boundary check: confirm no code, configuration, graphify-out/, AGENTS.md or docs/ files were modified; verify with `git status` in this worktree that only files under `openspec/changes/worker-execution-sandbox/` changed. Files: git status output.
- [ ] 3.2 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration.

## Workflow follow-up

- The implementation (`WorkerAdapter`, MCP host, `SandboxBackend`, `Limiter`) is a later M1 OpenSpec change; this change is planning only and is not applied here.
- Archive the change after the project's review requirements are satisfied, then rerun `openspec validate --all --strict` per ADR-036.
