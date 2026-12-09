# Tasks

Documentation checks only (M0). No code, install, network, commit or push in this change.

## 1. Traceability

- [x] 1.1 Check every requirement in `specs/device-profile/spec.md` and `specs/local-models/spec.md` cites a PRD (DW-016, DW-018, DW-002, DW-021) or ADR (ADR-021, ADR-022, ADR-023, ADR-032) id, and every scenario is WHEN/THEN with a fixed fixture and no model or network dependency; verify by inspection against the spec text and record any gap in this file — Result: all 17 requirements cite a PRD/ADR id; 31 WHEN/THEN scenarios, all fixture-based; no gaps.
- [x] 1.2 Check the design's consumed contracts (`eligible()`, catalogue data, `SandboxBackend.levels()`, `Config.get()`, `Platform.paths()`, `browser-manager` consent offers) are referenced by capability name and not restated; verify by inspection of `design.md` against `proposal.md` Shared contracts (Consumed) — Result: `design.md` Context references each consumed contract by capability name only; nothing restated.

## 2. Acceptance criteria 1–6

- [x] 2.1 Criterion 1 — detection: confirm scenarios cover each field measured, an unreadable GPU as `unknown` (never zero), no network call and no install; verify in `specs/device-profile/spec.md` (requirements: Device profile detects the documented fields; Unreadable values are unknown, never zero or guessed; Detection is read-only…) — Result: confirmed; GPU-unreadable, read-only and missing-tool scenarios present.
- [x] 2.2 Criterion 2 — caps: confirm the recommendation never exceeds caps, low RAM lowers the count, and unavailable L1 is reflected in the level; verify in `specs/device-profile/spec.md` (requirements: Concurrency recommendation never exceeds the configured caps; Recommended sandbox level reflects what is actually available) — Result: confirmed; cap, low-RAM and unavailable-L1 scenarios present.
- [x] 2.3 Criterion 3 — fit: confirm the three worked numeric examples (`fits-gpu`, `fits-cpu-slow`, `does-not-fit`), assumptions listing, and that a model lacking tool calls stays ineligible for the worker role; verify in `specs/local-models/spec.md` and the example table in `design.md` — Result: confirmed; examples 8192/8192/104192 MB in both spec and design table; ineligibility scenario present.
- [x] 2.4 Criterion 4 — consent: confirm every install/download scenario shows size, source and licence and that declining changes nothing; verify in `specs/device-profile/spec.md` (Every install is offered…) and `specs/local-models/spec.md` (Downloading a model or runtime needs approval…) — Result: confirmed; decline-changes-nothing scenarios in both specs, unknown licence stated not hidden.
- [x] 2.5 Criterion 5 — contracts verbatim: diff the three contracts in `design.md` against `proposal.md` lines 37–39 and confirm the fit formula is present; verify with a text diff showing no differences in the contract lines other than surrounding list markers the proposal itself uses — Result: diff of proposal lines 37–39 vs the three design contract lines is empty (identical); fit formula present in `design.md`.

## 3. Validation

- [x] 3.1 Run `openspec validate device-local-models --strict` from the worktree root; verify it exits clean with no warnings (criterion 6) — Result: "Change 'device-local-models' is valid", exit 0, this run and at authoring.
- [ ] 3.2 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration
