# Tasks: M7-04 specialist integrations

## 1. Specification

- [x] 1.1 Create change `m7-04-specialist-integrations`: `proposal.md`
  (DW-025, DW-012, DW-022, DW-023; ADR-034, ADR-024, ADR-017, ADR-021,
  ADR-022, ADR-033; GitHub #69), `design.md` (decisions + scenario map,
  ADR-034 open questions settled), this `tasks.md`; `skip_specs: true`
  (behaviour already approved in
  `openspec/specs/specialist-integrations/spec.md`); verify with
  `openspec validate m7-04-specialist-integrations --strict`

## 2. Implementation (tests first, `node:test`, next to the code)

- [x] 2.1 `packages/devweft/src/plugins/manifest.ts`: additive
  `specialist` block in `validateManifest` (category enum, `provides`,
  `needsModel`; Kind 1 + `specialist` rejected); `plugins/index.ts`
  exports; `manifest.test.ts` cases (valid block, invalid category,
  missing field, Kind 1 rejection)
- [x] 2.2 `packages/devweft/src/specialists/activate.ts` +
  `activate.test.ts` + `index.ts`: `createSpecialistActivator`
  (`activateSpecialists`, `callTool`, `recordFileOutput`,
  `deactivateAll`) over store + plugin host + `verifyBeforeStart` +
  evidence store; deterministic lexicographic/lowest-identifier
  selection; lease fencing via `currentLease`/`assertFenced`; model gate
  via injected `eligibleModels()`; in-flight abort with late-result
  discard; partial-start failure → tags in `missing`; one named test per
  living-spec scenario (see design.md mapping), fake host + fake sandbox
  actor, no network, no real plugins spawned
- [x] 2.3 `packages/devweft/src/cli/serve.ts` (minimal): build one
  activator in `createServeDispatcher` (optional injected override),
  activate after lease + skill activation and before `backend.start`,
  deactivate on attempt exit and `shutdown()`; needs derived from
  `selectedSkills` `specialist:<tag>` tags. No API routes added

## 3. Checks

- [x] 3.1 `npx tsc --noEmit -p .`: TypeScript is not installed in this
  worktree (`node_modules/typescript` absent), so the repo's own
  typecheck runner skips cleanly with exit 0, exactly as designed
  (`scripts/typecheck.ts`); the gate must be rerun after `npm install`
- [x] 3.2 `npm run check` green (boundary check + full `node:test` suite):
  1431 pass / 0 fail / 11 skipped (1442 tests), also with `CI=true`
- [x] 3.3 `openspec validate m7-04-specialist-integrations --strict` green

## 4. Follow-up (NOT this task)

- [ ] 4.1 Task-needs store field + API surface (plugin-routes worker /
  later task); per-task plugin host instance so two tasks can run
  different adapters on one port concurrently; per-origin network proxy

## 5. Integration

- [x] 5.1 Lead architect reviews, archives and updates status
