# Tasks

Documentation only (M0). No code is written under this change; the `Knowledge` module is a later M2 change. Each task names the files it touches and the check that proves it.

## 1. Traceability and contract checks

- [x] 1.1 In `openspec/changes/knowledge-index/specs/knowledge-index/spec.md` and `specs/knowledge-search/spec.md`, confirm every requirement cites a PRD id (DW-013, DW-004, DW-023) or an ADR id (ADR-025, ADR-017, ADR-018, ADR-021); verify by scanning each `### Requirement:` block for a citation. — Result: 21/21 requirements cite a PRD/ADR id (grep scan, no uncited descriptions).
- [x] 1.2 In `design.md`, confirm both owned contracts from `proposal.md` appear verbatim and the FTS5 table layout (`files`, `words`, `grams`) is present; verify with a diff of the contract lines against `proposal.md`. — Result: contract diff empty (verbatim); all three FTS5 tables documented.
- [x] 1.3 Confirm requirement descriptions stay under 500 characters and every scenario has a WHEN and a THEN step; verify by inspection of both spec files (strict validation in 3.2 also enforces this). — Result: longest description 214 chars; 39 scenarios, 39 WHEN and 39 THEN lines.

## 2. Acceptance criteria 1-4 coverage

- [x] 2.1 Confirm `specs/knowledge-index/spec.md` has scenarios for each exclusion class (secrets, `.git`/dependency folders, `.gitignore`, file over the 512 KB cap), for incremental sync (add, change, delete), and for a rebuild from scratch equal to incremental sync. — Result: all present (9 keyword hits; every exclusion class and sync verb has a scenario).
- [x] 2.2 Confirm `specs/knowledge-search/spec.md` has a scenario where a project A MCP search never returns project B's rows, including the missing-scope rejection. — Result: present (*Search never crosses projects*: MCP leak + missing-scope rejection scenarios).
- [x] 2.3 Confirm `knowledge-search` scenarios cover results labelled as data, so injected text in a result cannot change task state. — Result: present (*Results are labelled data, never instructions*).
- [x] 2.4 Confirm scenarios state optional adapters are off by default, need owner approval, and the default path makes no network or model call. — Result: present (*Optional adapters behind the KnowledgeIndex port*; *Default path makes no network or model call*).
- [x] 2.5 Confirm failure states are covered: corrupt index, rebuild, file over the cap, and permission denied; verify each appears as a scenario in the two spec files. — Result: all four covered (corrupt index, rebuild equivalence, 512 KB cap, permission denied).

## 3. Validation

- [x] 3.1 Run `openspec validate knowledge-index --strict` in the worktree root and record its output in the task report (acceptance criterion 6). — Result: `Change 'knowledge-index' is valid`, exit 0.
- [x] 3.2 Confirm the proposal's "Shared contracts" section is unchanged (only consumed contracts referenced by name in `design.md`); verify with `git diff` on `proposal.md` showing no modification. — Result: `git diff` on proposal.md empty; consumed contracts named only in design.md.

## 4. Integration

- [ ] 4.1 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration.
