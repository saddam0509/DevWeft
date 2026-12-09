# Tasks

## 1. Traceability and spec coverage

- [x] 1.1 Check every requirement in `specs/plugin-host/spec.md` and `specs/plugin-intake/spec.md` cites a PRD (DW-005, DW-012, DW-022, DW-023) or ADR (ADR-018, ADR-022, ADR-024, ADR-033, ADR-034) id in its text, and each requirement description is ≤ 500 characters; verify with `openspec validate plugin-interface --strict`
- [x] 1.2 Check acceptance criterion 1: scenarios cover manifest schema failure, unsupported protocol major, undeclared path/origin denial, secret/bearer never reaching the plugin, and Windows L0 labelling in `specs/plugin-host/spec.md`; verify by reading the scenario names listed in the report mapping
- [x] 1.3 Check acceptance criterion 2: crash, timeout, and malformed JSON-RPC scenarios each stop the plugin and mark the port unavailable with no silent fallback in `specs/plugin-host/spec.md`; verify by reading the scenario names listed in the report mapping
- [x] 1.4 Check acceptance criterion 3: approval shows capabilities, digest mismatch re-quarantines, upgrade triggers re-intake, and remote principal cannot approve in `specs/plugin-intake/spec.md`; verify by reading the scenario names listed in the report mapping

## 2. Contracts in design

- [x] 2.1 Check acceptance criterion 4: the three proposal contracts (manifest, JSON-RPC envelope, plugin states) appear verbatim in `design.md` "Shared contracts" and the port-method table covers `SkillScanner`, `KnowledgeIndex`, `BrowserEngine`, and `Gateway` mapped to their capability contracts; verify by diffing the quoted contract lines against `proposal.md` Shared contracts
- [x] 2.2 Check `design.md` records plugin state transitions for all six states and that ADR conflicts / unspecified `BrowserEngine` and `Gateway` operations are listed under "Open questions" without invented contracts; verify by reading the "Plugin state transitions" and "Open questions" sections

## 3. Validation

- [x] 3.1 Run `openspec validate plugin-interface --strict` from the worktree root and record its output (acceptance criterion 5); verify the command exits 0 with no errors or warnings
- [x] 3.2 Confirm this change touches only `openspec/changes/plugin-interface/` (no edits to `proposal.md`, `openspec/specs/`, `AGENTS.md`, `docs/`, or `graphify-out/`), no commit or push; verify with `git status --porcelain`

## 4. Integration

- [ ] 4.1 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration
