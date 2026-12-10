# Tasks: M7-02 plugin intake core (part A)

## 1. Specification

- [x] 1.1 Create change `m7-02-plugin-intake`: `proposal.md` (DW-005, DW-012,
  DW-022, DW-023; ADR-034, ADR-024, ADR-017, ADR-018, ADR-022, ADR-033;
  GitHub #61), `design.md` (decisions + scenario map), this `tasks.md`;
  `skip_specs: true` (behaviour already approved in
  `openspec/specs/plugin-intake/spec.md`); verify with
  `openspec validate m7-02-plugin-intake --strict`

## 2. Implementation (tests first, `node:test`, next to the code)

- [x] 2.1 Store migration 12 (`kind` column on `skill_intakes`; renumbered
  from 11 after M7-03 took 11):
  `packages/devweft/src/store/store.ts` + `types.ts` (`StoredSkillIntake.kind`,
  `InsertSkillIntakeInput.kind`); skills tests keep passing
- [x] 2.2 Shared-path generalisation with optional params:
  `packages/devweft/src/skills/intake.ts` (`landSkill.kind`,
  `inspectIntake.findings`), `packages/devweft/src/skills/decisions.ts`
  (`decideIntake` event-kind/actor, `approveSkill` event-kind/kind override)
- [x] 2.3 `packages/devweft/src/plugins/intake.ts` + `intake.test.ts`:
  `landPlugin`, `inspectPluginIntake`, `describeForApproval`,
  `approvePlugin`, `verifyBeforeStart`, `startApprovedPlugin`,
  `revokePlugin`, `PluginIntakeError`; one named test per living-spec
  scenario (see design.md mapping) + full-network gate + one-port-per-plugin
- [x] 2.4 `packages/devweft/src/plugins/host.ts`: additive `stopPlugin(name)`
  on `PluginHost` (revocation stop path); `plugins/index.ts` exports
- [x] 2.5 Store `skills.test.ts` deep-equal updated for the `kind` field

## 3. Checks

- [x] 3.1 `npm run check` green (boundary check + full `node:test` suite):
  1262 pass / 0 fail / 4 skipped (1266 tests); targeted skills+store+plugins
  rerun 116/116 after the kind-correction
- [x] 3.2 `openspec validate m7-02-plugin-intake --strict` green; `tsc
  --noEmit` clean in new/changed-logic files (remaining repo errors are on
  lines untouched by this change — e.g. `api.ts:498`, `host.ts:46`,
  `registry.ts:163`, `store.ts:1981`, all pre-existing)

## 4. Follow-up (NOT this task)

- [ ] 4.1 Part B (M7-02b): loopback API routes + serve handlers + CLI
  commands for plugin land/inspect/describe/approve/start/revoke; the
  `admit()` local-scope check at the API boundary; approval-description
  rendering in the CLI/UI

## 5. Integration

- [ ] 5.1 Lead architect reviews, archives and updates status
