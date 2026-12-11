## 1. OpenSpec

- [x] 1.1 Change `m10-03-setup-wizard` (proposal, design, delta spec for `web-ui`, tasks); `openspec validate m10-03-setup-wizard --strict` green. Files: `openspec/changes/m10-03-setup-wizard/**`. Check: exit 0, no warnings.

## 2. Pure models (tests first)

- [x] 2.1 `src/setup-model.ts` + `test/setup-model.test.ts`: wire types, `hasUsableProvider`/`firstRunBannerVisible`, `gatewaysNeedingKey`, `testOutcome` (ok/rejected/unreachable/failed), `formatPlanValue`, `planWritesOverlay`, exact request bodies (`recipeApplyBody`, `vaultKeyBody`, `providerTestBody`, `pluginInstallBody`), secret-free `SetupProgress` parse/serialize + step states. Check: `node --test test/setup-model.test.ts` green.
- [x] 2.2 `src/providers-model.ts` + `test/providers-model.test.ts`: `providersFromDiscovery`, `healthLabel`, `mergeOverlayBadges` (reviewed + overlay-only rows). Check: green.
- [x] 2.3 `src/setup-progress.ts`: localStorage seam (`loadProgress`/`saveProgress`/`clearProgress`, key `devweft-setup-progress`).

## 3. API client (additive)

- [x] 3.1 `src/api.ts`: `getDiscovery`, `refreshDiscovery`, `listRecipes`, `getRecipe`, `planRecipe`, `applyRecipe`, `addVaultKey`, `testProvider`, `listAgentPlugins`, `installAgentPlugin`, `getRolesPreview`, `listOverlay` over one shared `postJson`; types re-exported from `setup-model.ts`. Tests appended in `test/api.test.ts` pinning URLs and bodies (green).

## 4. Views (JSX-free, server-render tested)

- [x] 4.1 `src/setup-view.ts`: five steps (Detect cards + rescan, Recipe list + diff-style plan + apply confirm with overlay checkbox, Key password field gated on `authRequired` + test outcomes, Plugins disclosed changes + confirm dialog + commands run, Done roles preview), sticky step nav, loading/empty/error/success per step, inert text. `test/setup-render.test.ts` green (15 tests).
- [x] 4.2 `src/providers-view.ts`: hub cards with health/needs-key/reviewed badges, per-row Test, Vault link, contextual empty/error. `test/providers-render.test.ts` green (5 tests).

## 5. Containers

- [x] 5.1 `src/setup-wizard.tsx`: fetches (lazy per step), single-flight guards, scope gate (`local`), progress persistence + resume, skip/start-over, key save (secret read from form field, cleared, sent once; only fingerprint kept), plugin install confirm, roles preview load.
- [x] 5.2 `src/providers-hub.tsx`: discovery + overlay fetch/merge (overlay failure degrades to unbadged rows), per-row test with single-flight.

## 6. Shell registration (additive only)

- [x] 6.1 `src/sections.ts`: new `setup` section after `providers`; `providers` + `setup` live. `src/section-icons.ts`: `setup: Rocket`. `src/palette.ts`: `setup: 'Setup'` label.
- [x] 6.2 `src/main.tsx`: route `providers` → hub, `setup` → wizard; discovery probe for the first-run banner. `src/dashboard-view.tsx`: additive `setupBanner` slot (banner only when no usable provider). `shell.tsx` needed no edit (it derives nav from `SECTION_IDS`).
- [x] 6.3 `src/styles.css`: `.setup-*` / `.providers-*` token-driven classes; reduced-motion block already zeroes transitions globally.

## 7. Evidence and gates

- [x] 7.1 Real check: scratch `devweft serve` (scratch `DEVWEFT_HOME`) + Playwright at 390/1440, dark/light, in `docs/research/evidence/ui-m10-03/` with README stating real vs fixture data.
- [x] 7.2 Gates: `npx tsc --noEmit -p .` 0 errors; `npm run lint` clean; `npm run web:test` green; `npm run web:build` ok; `npm run check` green (also `CI=true`); `openspec validate m10-03-setup-wizard --strict` green.

## 8. Review

- [x] Lead architect reviews, archives and updates status
