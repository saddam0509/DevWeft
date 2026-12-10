# Tasks: M3-05 — Skill registry (#48)

- [x] Store migration 10 + registry types/accessors (`skill_registry`,
  `skill_revoked_digests`, `skill_agent_paths`) in `store/store.ts`,
  `store/types.ts`, `store/index.ts`; store test in `store/registry-store.test.ts`
  (`M3-05` block, `LATEST_SCHEMA_VERSION`) proves rows round-trip.
- [x] Registry module `skills/registry.ts` (+ export in `skills/index.ts`):
  promote / verify+sync / activate / revoke / rollback / agent paths,
  reusing `inspect`/`treeDigest` and `skill_approvals` rows from M3-03/M3-04;
  tests in `skills/registry.test.ts` cover every living-spec scenario
  (scenario → test map in `design.md`).
- [x] API routes in `api/api.ts` (registry reads = read scope; writes =
  local-scope `command` kind) and `handleSkillRegistryCommand` in
  `cli/serve.ts` (own method, `requireHumanPrincipal`); HTTP tests in
  `cli/serve-skills-registry.test.ts` cover remote/local scenarios.
- [x] `devweft skill registry …` subcommands in `cli/skill.ts` via
  LoopbackClient only; tests extend `cli/skill.test.ts`.
- [x] `openspec validate m3-05-skill-registry --strict` passes; `npm run check` green.
- [x] Lead architect reviews, archives and updates status
