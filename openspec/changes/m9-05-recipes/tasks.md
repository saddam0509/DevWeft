# Tasks: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)

## 1. Specification

- [x] 1.1 Create change `m9-05-recipes`: `proposal.md`, `design.md`,
  delta specs for `recipes`, `provider-eligibility`, `client-api`,
  `cli`; verify with `openspec validate m9-05-recipes --strict`

## 2. Overlay write path (TDD)

- [x] 2.1 Failing-first: `models/overlay-write.test.ts` refusal table
  (no acknowledgement, gateway route, bad access, negative cost,
  missing evidence), permissions after write (0600), replace-in-place,
  and reload via `loadReviewedOverlay` after write
- [x] 2.2 Implement in `models/overlay.ts`: shared entry validator,
  `appendOverlayEntry` (atomic temp+rename at 0600, platform ACL kept),
  confirmation builder; loader behaviour unchanged

## 3. Recipes module + bundled data (TDD)

- [x] 3.1 Failing-first: `recipes/recipes.test.ts` schema validation
  (unknown keys at every level, bad enums, config/roles validation),
  plan purity and missing-with-fix, unverified-free → unknown cost,
  apply refusal without a live plan, export without secrets
- [x] 3.2 Implement `packages/devweft/src/recipes/` (`index.ts` port:
  types, `validateRecipe`, bundled loader, `planRecipe`,
  `applyRecipePlan`, import/export builders), no store access
- [x] 3.3 Author the five bundled recipes in
  `packages/devweft/recipes/` from register/test-grounded facts only;
  add `recipes` to the npm `files` whitelist and embed the data for
  the SEA bundle

## 4. API routes + serve wiring (TDD)

- [x] 4.1 Failing-first:
  `cli/serve-recipes-routes.test.ts` (overlay refusals, after-write
  permissions, reload; recipe list/show/plan/apply, expired plan
  refused, human gate; unwired seam ⇒ 501)
- [x] 4.2 Implement routes in `api/api.ts` (`RecipesSeam`, route table)
  and handler methods in `cli/serve.ts` (human gate, validated
  setters, overlay writer, config + overlay reload, candidate
  rebuild); wire the seam in `runServe`

## 5. CLI commands (TDD)

- [x] 5.1 Failing-first: `cli/overlay.test.ts` and `cli/recipe.test.ts`
  (prompt declined ⇒ exit 2 and no dial; `--yes` writes; recipe
  list/show/plan/apply/import/export against a live in-process
  controller; unreachable ⇒ exit 4)
- [x] 5.2 Implement `cli/overlay.ts` and `cli/recipe.ts` (loopback
  client only, mirroring `cli/roles.ts`), dispatch in `cli/index.ts`

## 6. Gates

- [x] 6.1 `npx tsc --noEmit -p .` clean; `npm run check` green (also
  with `CI=true`); `openspec validate m9-05-recipes --strict` green;
  tick completed tasks here except 6.2
- [ ] 6.2 Lead architect reviews, archives and updates status

## Correction 1 (post-merge review, owner's machine run)

- [x] C1.1 Planner takes gateway/local-server endpoints from the
  injected cached discovery report: reachable (incl. authRequired)
  ⇒ discovered URL + no missing entry; authRequired ⇒
  `needs a key: devweft key add <id>` hint; unreachable/absent ⇒
  recipe default + missing entry. Serve passes
  `discoveryService().cached()` (injected-report seam for tests).
- [x] C1.2 Human CLI plan prints one line per change (config,
  changed roles expanded per assignment, overlay annotated with
  `--confirm-overlay`); `--json` keeps the full structure.
- [x] C1.3 Overlay entries written from recipes are stamped truthfully:
  `reviewedBy` = confirming principal, `reviewedAt` = apply-time
  clock, recipe id appended to the evidence (`recipe:<id>`); never
  written without `confirmOverlay === true`. Tests assert the stamp
  equals the injected clock and a refused confirmation writes nothing.
- [x] C1.4 Lint: remove the empty fallback in the spread at
  `serve-recipes-routes.test.ts:81`
  (`unicorn/no-useless-fallback-in-spread`).
- [x] C1.5 Gates: `npx tsc --noEmit -p .` (0), `npm run lint` (0),
  `CI=true npm run check` green,
  `openspec validate m9-05-recipes --strict` green.
