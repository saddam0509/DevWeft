# Tasks

## 1. OpenSpec change artifacts

- [x] 1.1 Create proposal.md, design.md, tasks.md and `skip_specs: true` (no requirement change; the living `skill-intake` spec is implemented as written) — verified by `openspec validate m3-03-skill-intake-core --strict` passing

## 2. Store migration 7 and accessors

- [x] 2.1 Add migration 7 (`skill_intakes`, `skill_findings`, `skill_scan_runs`, `skill_approvals`) to `packages/devweft/src/store/store.ts` with types in `types.ts` and exports in `index.ts` — verified by `store/skills.test.ts` fresh-database and upgrade tests using `LATEST_SCHEMA_VERSION`
- [x] 2.2 Add skill accessors (intake insert/get/list/inspection update, findings replace/list, scan-run and approval record/list) — verified by round-trip and foreign-key tests in `store/skills.test.ts`

## 3. Skills inspector (read-only)

- [x] 3.1 Add `packages/devweft/src/skills/types.ts` and `inspect.ts`: bounded walk, Agent Skills validation, high/medium inventory findings, licence detection, tree digest, provisional risk — verified by named scenario tests in `inspect.test.ts` (validation 5, high inventory 7, medium/allowed-tools 4, licence 2, digest 5, never-executes 2)
- [x] 3.2 Export the module port from `skills/index.ts` including the M3-04 scanner-port types (no behaviour) — verified by the boundary check in `npm run check`

## 4. Quarantine landing and intake persistence

- [x] 4.1 Add `landSkill` (bounded copy into `<data>/quarantine/<intake-id>/`, `skill.quarantined` event, nothing outside quarantine) and `inspectIntake` (re-inspect from the verified quarantine path, persist findings/licence/digest atomically) in `skills/intake.ts` — verified by named scenario tests in `intake.test.ts`

## 5. Verification

- [x] 5.1 Run `npm run check` and `openspec validate m3-03-skill-intake-core --strict`; both green, summary lines recorded in the worker report

## 6. Review

- [x] 6.1 Lead architect reviews, archives and updates status
