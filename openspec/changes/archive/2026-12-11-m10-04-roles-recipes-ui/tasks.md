## 1. OpenSpec

- [x] 1.1 OpenSpec change `m10-04-roles-recipes-ui` (proposal, design, delta spec for `web-ui`, tasks); `openspec validate m10-04-roles-recipes-ui --strict` green before implementation.

## 2. Pure logic and API client (tests first)

- [x] 2.1 `src/roles.ts` pure helpers (chain move/add/remove, roles equality/dirty, candidate union from discovery + overlay, save-refusal message extraction) + `test/roles.test.ts` (`node --test`, install-free).
- [x] 2.2 `src/recipes.ts` pure helpers (plan change formatting, import file parse + preview summary, apply body) + `test/recipes.test.ts` (`node --test`, install-free).
- [x] 2.3 Additive client functions in `src/api.ts` (`getRoles`, `putRoles`, `getRolesPreview`, `getDiscoveryModels`, `getOverlayEntries`, `listRecipes`, `getRecipe`, `planRecipe`, `applyRecipe`, `importRecipe`) + stubbed-fetch request-body tests in `test/api.test.ts`.

## 3. Views (JSX-free, server-render tested)

- [x] 3.1 `src/roles-view.ts`: loading/empty/error/success states, six role sections (chain rows with drag + up/down/remove, rules controls, enabled toggle), preview pane, save/refusal/reset/guard regions; rendered inert. `test/roles-recipes-render.test.ts` (skip-guarded on react-dom absence, as `plugins-render.test.ts`).
- [x] 3.2 `src/recipes-view.ts`: gallery cards, detail, plan diff (changes/missing/unverified), confirm/apply with overlay checkbox, import file + preview; `test/roles-recipes-render.test.ts` similarly guarded.
- [x] 3.3 Containers in `main.tsx` (state, debounced preview fetch, single-flight sends, unsaved guard) + additive registration: `roles`/`recipes` into `LIVE_SECTION_IDS` (`sections.ts`), section routing (`main.tsx`); `section-icons.ts` unchanged (icons exist). Additive token-based classes in `styles.css` (design D1 flags this file-scope addition for the architect).

## 4. Evidence and gates

- [x] 4.1 Real check: scratch `devweft serve` (scratch `DEVWEFT_HOME`), built web UI served by the controller, Playwright screenshots at 390 and 1440 in dark and light for Roles and Recipes, saved to `docs/research/evidence/ui-m10-04/` with a README stating what is real and what is fixture data.
- [x] 4.2 Gates: `npx tsc --noEmit -p .` 0 errors; `npm run lint`; `npm run web:test`; `npm run web:build`; `npm run check` (also `CI=true`); `openspec validate m10-04-roles-recipes-ui --strict`. All exit codes reported; `graphify query` conclusions verified against source.

## 5. Handover

- [ ] Lead architect reviews, archives and updates status.
