# Tasks

## 1. OpenSpec change artifacts

- [x] 1.1 Create proposal.md, design.md, tasks.md and `skip_specs: true` (no requirement change; the living `skill-intake` spec is implemented as written) — verified by `openspec validate m3-04-skill-intake-decisions --strict` passing

## 2. Scanner normalisation and sealed execution

- [x] 2.1 Add `packages/devweft/src/skills/scanners.ts`: JSON + SARIF normalisation into `NormalisedScannerFinding`, `runScanners` orchestration (append findings, record scan runs, no-scanner completion, crash → incomplete run) — verified by scenario tests in `scanners.test.ts` (JSON normalised, SARIF normalised, no scanner installed, scanner reports incomplete, scanner crashes, completed zero-findings)
- [x] 2.2 Add `packages/devweft/src/skills/sealed-scanner.ts`: SkillSpector adapter over `SandboxBackend.run(spec, 'L2')` with `scan --no-llm --format json --fail-on-incomplete`, network disabled, empty env; unavailable/crashed/unparsable → incomplete — verified by stub-backend tests in `sealed-scanner.test.ts` (runs sealed with no network, network attempt refused → never clean, no model call during sealed scan)

## 3. Risk classification and decision policy

- [x] 3.1 Add `packages/devweft/src/skills/decisions.ts`: final risk classification across all findings, `decideIntake` status/event transitions (`blocked` + `skill.blocked`), `approveSkill` (one-click vs review kinds, unknown-licence and incomplete-scan gates), `overrideSkill` (non-empty reason, per-digest only), `rejectSkill` (no approval row), `verdictFor` labelling (never "safe") — verified by scenario tests in `decisions.test.ts` (high dominates, medium only, no findings low; high blocked + event; override unblocks one digest; empty-reason override refused; override does not carry to new digest; medium awaits review; medium reject; medium approve; low one-click; low unknown licence not one-click; low incomplete scan not clean; clean wording; incomplete not labelled no-findings; "safe" never used)
- [x] 3.2 Export the new surface from `skills/index.ts` — verified by the boundary check in `npm run check`

## 4. Store accessor (no migration)

- [x] 4.1 Add `updateSkillStatus(id, status)` accessor to the Store port (`store/types.ts`, `store/store.ts`, `store/index.ts`) — verified by round-trip test in `store/skills.test.ts` using `LATEST_SCHEMA_VERSION`

## 5. Serve routes and CLI

- [x] 5.1 `packages/devweft/src/api/api.ts`: `GET /v1/skills` + `GET /v1/skills/:id` (read scope), `POST /v1/skills/:id/commands` (local scope, delegated) — verified by HTTP tests in `cli/serve-skills.test.ts`
- [x] 5.2 `packages/devweft/src/cli/serve.ts`: `handleSkillCommand` — `requireHumanPrincipal` before any write, dispatch approve/override/reject to `decisions.ts` — verified by `serve-skills.test.ts` (remote approve refused, remote override refused, agent/architect refused, local approval admitted)
- [x] 5.3 New `packages/devweft/src/cli/skill.ts` (`list|show|approve|override|reject` over `LoopbackClient`, never opens the store) + `skill` case and usage line in `cli/index.ts` — verified by `skill.test.ts` (loopback round-trip, unreachable without controller, human decision through CLI)

## 6. Verification

- [x] 6.1 Run targeted tests for changed modules, then `npm run check` and `openspec validate m3-04-skill-intake-decisions --strict`; both green, summary lines recorded in the worker report

## 7. Review

- [x] 7.1 Lead architect reviews, archives and updates status

## 8. Remaining / for architect review (recorded by worker)

- 8.1 `rejectSkill` appends no decision event (spec event vocabulary is `skill.blocked`/`skill.approved`/`skill.overridden` only) — review may challenge; reject is observable as no approval row + unchanged status.
- 8.2 No intake-creation route in serve yet (D8): `landSkill`/`inspectIntake`/`runScanners` are library-level; the CLI decision surface operates on intakes landed by tests or later wiring. Wiring landing/scanning behind the API is follow-up architect work.
- 8.3 Real L2 backend + real SkillSpector binary are absent today: sealed runs record incomplete in production (honest ADR-022 behaviour); the adapter spec is proven against a stub backend. Nothing runs a scanner outside `SandboxBackend.run(spec, 'L2')`.
