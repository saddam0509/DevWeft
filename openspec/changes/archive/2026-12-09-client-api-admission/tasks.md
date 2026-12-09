# Tasks

Documentation checks only — this change writes no code (M0). Each task names the files it touches and the check that proves it.

## 1. Traceability and contract fidelity

- [x] 1.1 In `specs/client-api/spec.md` and `specs/remote-access/spec.md`, every requirement cites a PRD id (DW-003, DW-019, DW-022, DW-024) or ADR id (ADR-017, ADR-018, ADR-027, ADR-031, ADR-033) in its text; verify with `grep -c "Requirement:"` matched against `grep -cE "DW-|ADR-"` per file. — PASS: 11 requirements / 12 DW-ADR citations in each file.
- [x] 1.2 In `design.md`, the Shared contracts section copies `admit()`, the error envelope, the version endpoint and the route-scope rule verbatim from `proposal.md`; verify by diffing those lines against proposal.md lines 43–46. — PASS: diff clean, identical lines design.md 27–30 vs proposal.md 43–46.
- [x] 1.3 In `design.md`, the route-to-scope table lists every task and provider endpoint named in `openspec/specs/task-lifecycle/spec.md` and `openspec/specs/provider-catalogue/spec.md` with scope `read`, `approve` or `local`; verify each named endpoint appears once. — PASS: `/api/catalogue`, `/api/overlay`, `/api/models` each listed once with `read`; task reads `read`, commands `local`, approval gate `approve`, SSE `read`.

## 2. Acceptance criteria 1–3 (spec scenarios)

- [x] 2.1 Criterion 1 — `specs/client-api/spec.md` + `specs/remote-access/spec.md` contain scenarios for: bad Host, foreign Origin, missing bearer token, wrong bearer token, bearer token via remote host, reused one-time UI token, expired remote session, missing scope; verify by searching scenario names for each keyword. — PASS: all 8 named scenarios present (Foreign Host/Origin, Missing/Wrong bearer, Bearer via remote host, Reused one-time token, Expired remote session, Missing scope).
- [x] 2.2 Criterion 2 — `specs/remote-access/spec.md` contains scenarios for pairing issue, single use, 5-minute expiry, 12 h session expiry, and revoke closing streams; verify each scenario exists with a WHEN/THEN pair. — PASS: pairing redeemed / single-use / 5-min expiry / expired-session / revoke one / revoke all scenarios, each with WHEN+THEN.
- [x] 2.3 Criterion 3 — `specs/client-api/spec.md` contains an SSE resume-after-controller-restart scenario asserting no gap and no duplicate; verify the scenario text states both. — PASS: "Resume after controller restart has no gap or duplicate" states both in its THEN.

## 3. Requirement format checks

- [x] 3.1 Every requirement in both spec files is under 500 characters (text between `### Requirement:` and its first scenario) and every scenario has a WHEN/GIVEN and a THEN; verify with `openspec validate client-api-admission --strict` (flags both). — PASS: 0 requirements over 500 chars, 0 scenarios missing WHEN/THEN; strict validate clean.
- [x] 3.2 Every scenario is deterministic and testable without model calls (no paid model, no network); verify by reading each scenario — all inputs are headers, cookies, tokens, event ids or clocks. — PASS: all 43 scenarios keyed only on headers/cookies/tokens/event ids/clocks; no model or network dependence.

## 4. Validation and integration

- [x] 4.1 Run `openspec validate client-api-admission --strict` and record the output; criterion 5 passes only on a clean run. — PASS: "Change 'client-api-admission' is valid" (exit 0).
- [x] 4.2 Confirm no file outside `openspec/changes/client-api-admission/` was edited (`git status --porcelain` shows only that directory). — PASS: only untracked design.md, specs/, tasks.md inside the change dir (plus the lead architect's design.md open-question edit).
- [ ] 4.3 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration.

## Workflow follow-up

- Lead architect reviews the diff against the specs and ADRs, then archives the change (`/opsx-archive`) after review; rerun `openspec validate --all --strict` after archiving.
