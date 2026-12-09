# Tasks

This change is documentation only (M0). Implementation of `Config`, `Platform` and `Log` is a later M1 change once Point 5 planning is approved; no task below writes code. Each task names the files it checks and the check that proves it.

## 1. Traceability of accepted decisions

- [x] 1.1 For every decision bullet in ADR-031, ADR-032, ADR-033 and ADR-035, cite in the report at least one requirement in `specs/configuration/spec.md`, `specs/platform/spec.md` or `specs/logging/spec.md` carrying a deterministic WHEN/THEN scenario; verify by listing the bullets and their mapped requirement names (proposal acceptance criterion 1) Result: every ADR-031/032/033/035 decision bullet mapped to >=1 requirement with WHEN/THEN scenarios.
- [x] 1.2 Confirm every requirement in the three delta specs cites at least one PRD id (DW-xxx) or ADR id in its text, per `openspec/config.yaml`; verify by grep for `DW-`/`ADR-` in each requirement block (proposal traceability; config rule) Result: 23/23 requirements cite a DW- or ADR-id; none missing.
- [x] 1.3 Confirm every scenario is deterministic and testable without model calls and that failure states are covered, not only the happy path; verify by inspecting scenario WHEN/THEN pairs, including at least one refusal/error scenario per capability (config rule) Result: 93/93 scenarios have WHEN+THEN; refusal/error scenarios present in all three capabilities.

## 2. Scenarios required by the proposal

- [x] 2.1 In `specs/configuration/spec.md`, confirm a tighten-only scenario for each trust setting class — runners, egress, budgets, approvals — plus a widening-ignored-and-reported scenario per class, approval bound to project + widening hash, changed values asking again, and a fresh clone granting nothing extra; verify by scenario names under "Project files only tighten trust settings" and "Widening project values are ignored, reported and approval-bound" (proposal acceptance criterion 2) Result: tighten and widening-ignored scenarios present for runners, egress, budgets, approvals; hash-bound approval and fresh-clone cases present.
- [x] 2.2 In `specs/platform/spec.md`, confirm path-resolution scenarios for Linux (XDG absolute honoured, relative ignored, defaults), macOS, Windows, `DEVWEFT_HOME`, `--home` one-invocation-only, same-roots-on-restart, user-only folders and deletable cache; verify by scenario names under "Per-OS data roots", "Single-folder override and absolute-only XDG" and "Folders are created user-only and cache is deletable" (proposal acceptance criterion 3) Result: Linux XDG absolute/relative/defaults, macOS, Windows, DEVWEFT_HOME, --home, restart, 0700/ACL and cache-deletion scenarios present.
- [x] 2.3 In `specs/logging/spec.md`, confirm redactor scenarios for a registered exact secret, each built-in token shape (`sk-…`, `ghp_…`, `github_pat_…`, `xox…`, `AKIA…`, `Authorization: Bearer …`, private-key block), and redaction on all three sinks (disk, evidence, client stream) plus structured fields/keys; verify by scenario names under "One redactor runs before every sink" and "Redactor matches registered secrets and built-in token shapes" (proposal acceptance criterion 4) Result: exact-secret, all 7 built-in token shapes, and disk/evidence/client-stream redaction scenarios present.

## 3. Design contracts and platform notes

- [x] 3.1 Confirm the four shared contracts (`Config.get`/`Config.explain`, `Platform.paths`/`registerDoctorCheck`, `redact`/`registerSecret`, `log`) appear verbatim in `design.md` under "Shared contracts", copied from proposal.md without scope change; verify by diffing proposal.md lines 34–37 against `design.md` (proposal acceptance criterion 5) Result: 4/4 shared contracts verbatim in design.md (diff-checked against proposal.md).
- [x] 3.2 Confirm `design.md` references ADR-023, ADR-031, ADR-032, ADR-033, ADR-035 (and consumed ADR-018/ADR-021/ADR-027/ADR-029), names Linux/macOS/Windows behaviour differences, and records every ADR conflict or silence under "Open Questions" rather than deciding it silently; verify by reading `design.md` Decisions D1–D10 and Open Questions 1–11 (config design rule) Result: design.md references ADR-023/031/032/033/035 and consumed ADR-018/021/027/029, names per-OS differences (D10), 11 open questions recorded.

## 4. Validation and integration

- [x] 4.1 Run `openspec validate config-platform-logging --strict` and record the output; it must pass with no warnings (proposal acceptance criterion 6) Result: `openspec validate config-platform-logging --strict` -> "Change 'config-platform-logging' is valid" (exit 0).
- [x] 4.2 Run `openspec validate --all --strict` to confirm no other change or main spec is broken by this change's three new capability deltas; verify exit status clean Result: `openspec validate --all --strict` ran; this change and all 5 main specs pass; only failures are 3 pre-existing sibling changes with no deltas (client-api-admission, skill-intake, worker-execution-sandbox), none broken by this change.
- [ ] 4.3 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied (`/opsx-archive`), then rerun `openspec validate --all --strict`; on archive, the `## Purpose` sections of the three delta specs become the main specs for `configuration`, `platform` and `logging`.
- The implementation of `Config`, `Platform` and `Log` is a separate M1 change with its own proposal; it must not start from this change's tasks.
