# Tasks

## 1. OpenSpec draft (this change)

- [x] 1.1 Create proposal.md, design.md, specs/cli/spec.md delta and tasks.md under `openspec/changes/skill-cli-decision-result/` — verified by `openspec validate skill-cli-decision-result --strict` passing
- [x] 1.2 Verify exact shapes in source before scoping: `decisions.ts` (`ApprovalResult`, reject result), `serve.ts handleSkillCommand` (`{ skill: result }`), `api.ts` `serializeSkillIntake`/`serializeSkillDetail` (`SkillSummary` fields), `cli/skill.ts` casts to `printSummary`, `cli/plugin.ts` typed-result precedent, `render.ts sanitize` throw site — recorded in design.md "Verified current shapes"
- [x] 1.3 Trace PRD DW-012/DW-024 (and DW-003/DW-022) in `docs/requirements/PRD.md`, ADRs 017/018/020/024/038, EXECUTION.md scenario 6, GitHub #29 relation (no synthetic issue) — recorded in proposal.md Traceability

## 2. Failing tests first (human rendering, real controller shapes)

- [x] 2.1 In `packages/devweft/src/cli/skill.test.ts` (existing real in-process controller harness): add human-mode (`json: false`) `override` on a blocked intake — expect exit `0`, stdout carries intake id / `status: approved` / kind `override`, approval row + `approved` status in store. Verify it fails pre-fix (throws / exit `1` after commit).
  - RED verified: pre-fix run fails 4/14 with `TypeError: Cannot read properties of undefined (reading 'length')` at `sanitize` (`render.ts:15`) via `printSummary` (`skill.ts:331`), after the server commit. Post-fix the test passes.
- [x] 2.2 Same file: human-mode `approve` on a clean low-risk inspected intake — expect exit `0` and kind `one-click` from the returned `ApprovalResult`. Verify pre-fix failure.
  - RED verified in the same pre-fix run (throw at `skill.ts:453`); post-fix passes with digest + approver shown and no "safe" wording.
- [x] 2.3 Same file: human-mode `reject` on a review intake — expect exit `0`, `approved: false` shown, no approval row, status unchanged. Verify pre-fix failure.
  - RED verified in the same pre-fix run (throw at `skill.ts:468`); post-fix passes.

## 3. Implementation (client-side rendering only)

- [x] 3.1 `packages/devweft/src/cli/skill.ts`: declare `SkillApproval` (`intakeId`, `kind`, `treeDigest`, `approver`, `status`) and the reject result type mirroring the server payloads; type the `approve`/`override`/`reject` requests with them and remove the `as SkillSummary` casts on those three cases. Touch `printSummary`/`printDetail` not at all.
  - Implemented as: type-only import of the existing exported `ApprovalResult` from `../skills/index.ts` (boundary check ok — `cli/serve.ts` already imports values from the same port; type-only adds no runtime edge), plus a narrow local `SkillRejection` wire shape (`{ intakeId, status, approved }`, matching `rejectSkill`). The three `as SkillSummary` casts are gone; `printSummary`/`printDetail` untouched.
- [x] 3.2 Same file: add typed decision rendering — human approve/override line from returned fields only (intake id, status, kind, digest, approver, each `sanitize()`d as data); human reject line from `{ intakeId, status, approved }`; `--json` emits the returned object verbatim via `jsonLine` (byte-identical to today). No summary field (`sourceName`/`licence`/`risk`/`verdict`) is read or fabricated on a decision payload, and nothing labels a skill "safe".
  - `printApproval`/`printRejection` added beside `printSummary`; `--json` prints the returned object via `jsonLine` exactly as before (verified field-for-field in task 4.1).
- [x] 3.3 Confirm untouched by diff: `fail()` exit-code mapping (ordinary refusal `1`, admission `3`, usage `2`, unreachable `4`), `serve.ts`, `api.ts`, `decisions.ts`, authorization, persistence, events/logs, consent/verdict wording, web UI.
  - `git status` shows only `cli/skill.ts`, `cli/skill.test.ts` and this change's artifacts modified; `fail()` and all server/persistence/consent surfaces untouched.

## 4. Targeted verification

- [x] 4.1 `skill.test.ts` human + `--json` decision cases: `--json` approve/override/reject each exactly one line, field-for-field the returned result object (locks unchanged contract); human ordinary refusal (re-approve) exits `1` with envelope on stderr, no decision line, no duplicate approval row.
  - Added `--json` verbatim case (exact 5-field `ApprovalResult`, `one-click`, digest pinned) and human refusal case (exit `1`, `already approved` on stderr, empty stdout, single approval row). Both pass.
- [x] 4.2 Run targeted suites: `node --test packages/devweft/src/cli/skill.test.ts packages/devweft/src/cli/plugin.test.ts packages/devweft/src/cli/serve-skills.test.ts packages/devweft/src/skills/decisions.test.ts` — all green; `npm run lint` and `npm run typecheck` show no new failures.
  - 48/48 pass. `scripts/check-boundaries.ts` ok. Typecheck exit `0` (real `tsc` via linked `node_modules` from a sibling worktree, removed after). Scoped `oxlint --deny-warnings` on the two touched files exit `0`. (Default `node`/`npm run lint` PATH gaps on this host are pre-existing environment facts, not failures of this change.)
- [x] 4.3 Manual exact-shape check: normal CLI (`node packages/devweft/src/main.ts skill approve|reject|override --id …`, human mode) against a scratch `DEVWEFT_HOME` controller — success and ordinary refusal both behave per spec; if an integration harness is used instead, it must return the exact production `ApprovalResult`/reject shapes from the real `ServeHandler`, never hand-invented summary fields. Final packaged consent UI evidence recorded separately as independent evidence only (does not gate this change).
  - Satisfied by the real-controller harness above: `skill.test.ts` drives the normal CLI code path (`runSkillCommand` → `LoopbackClient` → real `ServeHandler`/`handleSkillCommand`) returning the exact production `ApprovalResult`/reject shapes; no hand-invented summary fields anywhere. A separate live `main.ts` + packaged-binary run was not duplicated here; packaged consent UI remains independent evidence for the owner/architect, per scope.

## 5. Wrap-up

- [ ] 5.1 `openspec validate skill-cli-decision-result --strict` clean at archive time; archive moves the change under `openspec/changes/archive/` and the living `cli` spec gains the requirement verbatim.
- [ ] 5.2 Update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` with the shipped fix, test totals and evidence pointer (worker does not edit them during apply; architect/lead updates at integrate).
- [ ] 5.3 Lead architect reviews the diff against this spec set and the consent evidence (`/tmp/opencode/consent-verify-2e294bdd/REPORT.md` G1) before archive. Worker does not commit, merge, push, publish or archive.
