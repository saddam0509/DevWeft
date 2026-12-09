# Tasks

## 1. Traceability and contract fidelity

- [x] 1.1 Confirm every requirement in `specs/git-remote/spec.md` and `specs/project-onboarding/spec.md` cites a PRD id (DW-014, DW-015, DW-023) or ADR id (ADR-028, ADR-021, ADR-025, ADR-018, ADR-017, ADR-014); verify by listing requirement names against their citations. — 17/17 requirements cite DW/ADR ids.
- [x] 1.2 Confirm the three contracts in `design.md` match `proposal.md` "Shared contracts" verbatim, and that consumed capabilities (`task-lifecycle`, `provider-accounts`, `knowledge-index`, `client-api`) are referenced by name, not restated. — 3/3 contracts verbatim in proposal and design; consumed capabilities named only.
- [x] 1.3 Confirm requirement texts are under 500 characters and every scenario is WHEN/THEN with exactly four hashtags; verify with a heading/character count over both spec files. — max 217 chars; 34 scenarios all #### WHEN/THEN, 0 malformed.

## 2. Acceptance criteria 1-5 (proposal)

- [x] 2.1 Criterion 1: scenarios cover the no-remote project working end to end locally, connecting with each auth method (`gh`, `credential-helper`, `keychain-token`), and a credential never appearing in the store, config, logs or events; verify scenario names in `specs/git-remote/spec.md`. — 6/6 scenarios present (no-remote, 3 auth methods, credential absent + redacted).
- [x] 2.2 Criterion 2: push scenarios cover an allowed `task/*` push (and `ai/integration`), a refusal for each `checkPush` reason (`no-remote`, `scope-missing`, `protected-branch`, `force`), failure keeping commits with an event recorded, and no retry loop; verify scenario names and the four reasons in `specs/git-remote/spec.md`. — allowed task/ai pushes + 4 refusal reasons + auth/network failure, no retry loop.
- [x] 2.3 Criterion 3: onboarding scenarios cover each choice (skip, analyse, import, manual) and imports create `draft` tasks with their source, with re-running idempotent and no duplicate tasks; verify scenario names in `specs/project-onboarding/spec.md`. — skip/analyse/import/manual covered; imports draft with source; re-runs idempotent.
- [x] 2.4 Criterion 4: the three contracts appear verbatim in `design.md`, including the scope-to-operation table and the import-source mapping table with objective/acceptance-criteria fields; verify by diffing the contract bullets against `proposal.md`. — contracts verbatim; scope table + import mapping table present in design.md.
- [x] 2.5 Criterion 5: run `openspec validate git-github-onboarding --strict` and record the output; it passes with no errors. — `openspec validate git-github-onboarding --strict` → valid, exit 0.

## 3. Validation and integration

- [x] 3.1 Run `openspec validate git-github-onboarding --strict`; fix only artifacts under `openspec/changes/git-github-onboarding/` until it passes. — valid, exit 0; no fixes needed.
- [x] 3.2 Confirm no requirement authorises DevWeft to push to the default or protected branch, force-push, change repository settings, or store a credential value; verify by reading every requirement in both spec files. — no requirement authorises default/protected push, force-push, settings change, or credential storage.
- [ ] 3.3 Lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at integration.
