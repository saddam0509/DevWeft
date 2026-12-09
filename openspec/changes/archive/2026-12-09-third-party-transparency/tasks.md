# Tasks

Documentation checks only (M0). No implementation tasks: the notices generator, CI licence step and SBOM tooling are M1 work.

## 1. Traceability

- [x] 1.1 Check every requirement in `specs/third-party-transparency/spec.md` cites a PRD or ADR id (DW-001, DW-023; ADR-019, ADR-026, ADR-028, ADR-030) and that proposal.md Traceability matches; verify by reading both files and confirming each `### Requirement:` block carries at least one id.
- [x] 1.2 Check the ADR-028 allowlist in the spec ("CI refuses a disallowed or undetectable licence") matches `docs/decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md` line 39 verbatim (MIT, Apache-2.0, BSD, ISC, MPL-2.0) and the release SBOM at line 40; verify by comparing the two lines.
- [x] 1.3 Check each failure state required by the task is covered by a scenario: disallowed licence, no detectable licence, SBOM/notices mismatch, user declining terms, new version needing fresh acceptance; verify by listing the scenario names in `specs/third-party-transparency/spec.md`.

## 2. Acceptance criteria 1-5 (proposal.md)

- [x] 2.1 AC1: confirm scenarios cover the notices file listing every bundled component, NOTICE text for Apache-2.0 components that carry one, the licence view on CLI and web UI, and the SBOM matching the notices file with a mismatch failing the release gate; verify against the first four requirements in `specs/third-party-transparency/spec.md`.
- [x] 2.2 AC2: confirm CI scenarios show a disallowed licence failing, an undetectable licence failing, and an allowed licence passing; verify against the "CI refuses a disallowed or undetectable licence" requirement.
- [x] 2.3 AC3: confirm install scenarios show terms before every optional install, acceptance recorded with the version, declining changing nothing, and a new version asking again; verify against the four install-time requirements.
- [x] 2.4 AC4: confirm both shared contracts appear verbatim in `design.md` ("Shared contracts (verbatim from proposal.md)"); verify by diffing the two contract lines against `proposal.md` lines 31-32.
- [x] 2.5 AC5: run `openspec validate third-party-transparency --strict` and confirm it passes.

## 3. Validation and handover

- [x] 3.1 Run `openspec validate third-party-transparency --strict` from the worktree root (`/home/sadi/Projects/DevWeft-worktrees/third-party-transparency`) and record the output; verify exit code 0.
- [ ] 3.2 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration.
