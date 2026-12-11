# Design: M10-03 Guided setup wizard and providers hub (web) (#94)

## Context

Verified against source at base `38aa1c0` (M9-01 merge):

- `packages/web/src/sections.ts` holds the twelve `SectionId`s; the
  shell (`shell.tsx`) renders `SECTION_IDS`; `section-icons.ts` is a
  total `Record<SectionId, LucideIcon>`; `palette.ts` carries the total
  `SECTION_LABELS` record and builds palette results from
  `SECTION_IDS` (no section is hard-coded there). `main.tsx` routes
  views by `section` state; non-live sections fall through to
  `PlaceholderView`. `AppShell` owns sidebar/bottom-bar navigation.
- `packages/web/src/api.ts` is the same-origin client: `getJson` +
  per-route POST helpers classify every failure through `failure.ts`
  (`unreachable` / `not-admitted` / `error` / `empty`) and never read
  the HttpOnly cookie. `sessionScopes()` returns `['local']` when
  `/v1/version` answers — cookie sessions are local today.
- Pure view modules are `.ts` with `createElement` (no JSX) so
  `node --test` server-renders them (`plugins-view.ts`,
  `tasks-view.ts` precedent); `.tsx` views use JSX. Tests in
  `packages/web/test/` are `node:test`, import-free-safe on a fresh
  clone (`deps.ts` skip pattern), and stub `fetch`.
- Backend routes exist at base (verified in `packages/devweft/src/api/api.ts`
  route table and the CLI clients `cli/setup.ts`, `cli/recipe.ts`,
  `cli/providers.ts`, `cli/keys.ts`, `cli/roles.ts`):
  `GET /v1/setup/discovery`, `POST /v1/setup/discovery/refresh`,
  `GET /v1/recipes`, `GET /v1/recipes/:id`,
  `POST /v1/recipes/:id/plan`, `POST /v1/recipes/:id/apply`,
  `POST /v1/vault/keys`, `POST /v1/providers/:id/test`,
  `GET /v1/setup/plugins`, `POST /v1/setup/plugins/:id/install`,
  `GET /v1/roles/preview`, `GET /v1/overlay` (`{ overlay: OverlayRow[] }`).
- Wire shapes (UX-API-CONTRACTS.md + CLI body types): discovery report
  `DiscoveryReportBody`; recipes `{ recipes }` / `{ recipe }` /
  `{ plan }` / `{ applied }` with `RecipePlan { planId, recipeId,
  changes[{kind,key,from,to}], missing[{kind,id,fix}], unverifiedFree[],
  hints? }`; vault add body `{ provider, label, account?, secret,
  expiresAt? }` → `{ key }` whose `fingerprint` is last-4 only;
  connection test `{ ok, latencyMs, detail, checkedAt }`; plugin
  install `{ ok, detail, commands: string[][] }`; roles preview
  `{ preview: { computedAt, roles[{ role, active, reason, fallbacks[] }] } }`.
- Recipe apply contract (living `recipes` spec): a live `planId`
  (≤10 min) is required; config/roles are written; overlay entries are
  written only when `confirmOverlay === true`. The UI therefore sends
  an explicit checkbox value and names the overlay write in the
  confirmation text.
- Existing design tokens (`tokens.css`): `--state-running/review/failed/
  done` + tints, focus ring, glass panels, 8 px grid, ≤400 ms motion
  budget, `prefers-reduced-motion` handling in `styles.css`. New
  markup reuses `.panel`, `.btn-primary`, `.state-chip`, `.state-*`,
  `.model-chip`, `.empty-state`, `.fixture-banner`, `.skeleton-row`,
  `.coming-next` patterns plus new `.setup-*` / `.providers-*` classes
  in `styles.css` (external stylesheet only — strict CSP).
- No `presentation-surfaces` capability exists in `openspec/specs/`;
  the living web capability is `web-ui` (the archived
  `presentation-surfaces` change fed `cli`/`web-ui`). The delta
  therefore targets `web-ui` (MODIFIED views-coverage requirement
  copied word-for-word + ADDED wizard/hub requirements).

## Decisions

**D1 — Two new sections, shell registration additive.** Add `'setup'`
to `SectionId` (after `providers`), `SECTION_IDS`, `SECTION_ICONS`
(`Compass`-adjacent `Wand2`/`Sparkles`? — `Sparkles` is taken by
skills; use `Rocket`), `SECTION_LABELS` (`Setup`), and
`LIVE_SECTION_IDS`. Mark `providers` live. `isLiveSection` keeps
`PlaceholderView` for roles/vault/recipes/settings. The bottom bar is
unchanged (Setup reachable via the More sheet + palette, both of which
already iterate `SECTION_IDS`/`BOTTOM_BAR_REST`).

**D2 — Pure model modules own all testable logic.** Following the
`tasks-model.ts`/`plugins.ts` precedent:
- `src/setup-model.ts` — types mirroring the wire shapes; pure
  helpers: `hasUsableProvider(report)` (reachable gateway/local server
  with `models.length > 0` and not `authRequired`), `gatewaysNeedingKey(report)`,
  `providersFromDiscovery(report)` (hub rows: id, name, kind, url,
  reachable, authRequired, modelCount, health unknown → `null`),
  `testOutcomeLabel(result)` (ok / rejected / unreachable from
  `ConnectionTestResult`), `formatPlanValue(value)` (diff-style
  rendering, JSON for objects, `—` for null), `setupNavSteps(progress)`
  (step list with done/skipped/current), `defaultProgress()` /
  `serializeProgress` / `parseProgress` (localStorage JSON; secret
  fields impossible by construction — the type has no secret member),
  `firstRunBannerVisible(report)` (= `!hasUsableProvider`).
- `src/setup-view.ts` — JSX-free `createElement` presentation for all
  five steps + sticky step nav, driven by props (data, failure,
  progress, callbacks) exactly like `plugins-view.ts`, so the render
  test server-renders every state install-free. The wizard container
  (`src/setup-wizard.tsx`) owns fetches, single-flight guards and
  localStorage persistence; the POST bodies are built in the container
  from pure helpers in `setup-model.ts` (`vaultKeyBody`,
  `recipeApplyBody`, `pluginInstallBody`) so tests pin them.
- `src/providers-model.ts` + `src/providers-view.ts` — hub rows built
  from discovery + overlay (`mergeOverlayBadges` marks a provider
  `reviewed` when an overlay row matches its provider id), Test
  outcomes, empty-state copy with CLI hints.
- `src/setup-progress.ts` — storage seam (`loadProgress`/`saveProgress`
  over `localStorage` try/catch, mirroring `projects.ts`).

**D3 — API functions in `api.ts` (additive only).** One `postJson`
helper refactor is avoided (existing helpers stay untouched); new
functions follow the identical pattern: `getDiscovery`,
`refreshDiscovery`, `listRecipes`, `getRecipe`, `planRecipe`,
`applyRecipe`, `addVaultKey`, `testProvider`, `listAgentPlugins`,
`installAgentPlugin`, `getRolesPreview`, `listOverlay`. Types live in
`setup-model.ts`/`providers-model.ts` and are re-exported from
`api.ts` (mirroring the `plugins.ts` re-export pattern). Bodies are
exact JSON: plan `{}`, apply `{ planId, confirmOverlay }`, vault
`{ provider, label, secret }` (label = provider name, account
omitted), test `{}` (plus `keyId` when a vault key id is known),
install `{ agent, confirm: true }`.

**D4 — Scope gating is presentation; the server is authority.**
Wizard write buttons (Rescan, Apply, Save key, Test, Install) render
only when the session scopes include `local` (`canApprove` in
`scope.ts` covers `local|approve`; plugin install additionally
requires a human principal server-side, ADR-042). Without scope the
wizard shows the read-only notice and no mutation buttons — mirroring
`PluginsContainer`. Refusals from the server surface via the error
envelope message. Recipe apply additionally requires an explicit
confirmation dialog (plan summary + overlay sentence + checkbox);
plugin install requires its own confirm dialog listing the disclosed
changes. Both dialogs are hand-rolled focus-trapped `role="dialog"`
(modal pattern from `palette-view.tsx`/`MoreSheet`), never radix
(ADR-028 licence gate, M9-01 D5).

**D5 — Secrets: typed once, never persisted, never rendered.** The key
step's password input is uncontrolled-by-state where practical (read
from the DOM on submit, cleared immediately after the POST settles,
`autocomplete="off"`). The POST body contains the secret exactly once.
Success shows only the returned `VaultKey.fingerprint` (last-4).
Progress persistence has no secret field by type. Errors never echo
the input. Tests assert the request body carries the secret to the
correct route and that `parseProgress` output never contains it.

**D6 — First-run banner on the Dashboard.** `DashboardView` gains an
optional `setupBanner` slot: `main.tsx` fetches discovery once (via
`getDiscovery`) and passes `{ visible, onOpenSetup }` down; the pure
decision is `firstRunBannerVisible`. While discovery is loading or
failed the banner stays hidden (no flicker, no guessed banner). The
banner is a `role="status"` panel with a "Start guided setup" button
that selects the `setup` section. Registration is additive in
`main.tsx` (allowed file) and `DashboardView` props are extended
additively.

**D7 — Wizard navigation and resume.** The step list is
Detect → Recipe → Key (only when `gatewaysNeedingKey` is non-empty;
otherwise the step renders its "no key needed" state with Continue) →
Plugins → Done. Steps can be skipped via "Skip for now"; the sticky
nav shows done/skipped/current glyphs with text labels. Progress
`{ stepIndex, recipeId, appliedRecipeId, keyProvider, keyFingerprint,
testedProviders, collapsedSections, done }` persists on every change.
Reloading restores the furthest step; "Start over" clears to defaults.

**D8 — Evidence.** A scratch `devweft serve` (scratch `DEVWEFT_HOME`,
built web dist) driven by Playwright at 390 and 1440, dark and light,
captures: setup steps (detect with rescan, recipe list + plan view,
key step with auth-required gateway, plugins, done/roles preview),
providers hub (badges + test outcome), and the dashboard first-run
banner. Real vs fixture data is stated in the evidence README (the
serve is real; gateway/key fixtures depend on loopback probes — where
a gateway is unreachable the honest empty/unreachable states are the
capture). Bootstrap token never recorded.

## Open questions settled

- **Delta target capability?** `web-ui` (living spec). There is no
  `presentation-surfaces` spec in `openspec/specs/` to modify; the
  archived change of that name fed `cli`. MODIFIED copies the
  views-coverage requirement word-for-word; wizard/hub are ADDED.
- **Does `GET /v1/overlay` need a provider filter?** No — it returns
  all rows `{ overlay }`; the hub badges by `provider` id match,
  tolerant of unknown rows (shown as overlay-only entries).
- **Recipe apply body when no overlay entries exist?** Still sends
  explicit `confirmOverlay` (checkbox value, default false) — the
  server is authoritative either way; the UI never omits the field.
- **Test-provider body after adding a key?** `{ keyId }` from the
  vault add response when available, else `{}` — the server resolves
  env/vault keys per the connection-test spec.
- **Setup icon?** `Rocket` (lucide, ISC) — free, no new dependency.
- **Playwright?** Present in the main checkout's `node_modules` and
  `~/.cache/ms-playwright/chromium-1255` locally; evidence script uses
  the workspace install at capture time and records skips honestly if
  absent (per task constraint).
