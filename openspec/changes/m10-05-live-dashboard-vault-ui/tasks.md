## 1. OpenSpec

- [x] 1.1 Change `m10-05-live-dashboard-vault-ui` (proposal, design, delta spec for `web-ui`, tasks); `openspec validate m10-05-live-dashboard-vault-ui --strict` green.

## 2. Dashboard model (`src/dashboard.ts`, tests first)

- [x] 2.1 `test/dashboard.test.ts` extended first: 501 → fixture source; network failure → unreachable failure (changed expectation, scenario-cited); `boardColumnModel` link/empty/cards; `isTaskEventRefresh`; `DASHBOARD_POLL_MS === 10000`; tokenEconomizer parse; `draft`/`leased`/`blocked` labels. RED confirmed.
- [x] 2.2 `src/dashboard.ts`: `TokenEconomizerRow` + optional `Dashboard.tokenEconomizer`; `loadDashboard()` 404/501-fixture + network-unreachable semantics; `boardColumnModel()`; `isTaskEventRefresh()`; `DASHBOARD_POLL_MS`; new state labels. Tests green.

## 3. TokenEconomizer panel (`src/tokeneconomizer-view.ts`)

- [x] 3.1 `test/tokeneconomizer-view.test.ts`: verbatim rows + "proposals are never applied automatically" + no savings figure; absent/empty → Setup > Agent plugins empty state with CLI hint; unknown numeric → `—`; malicious text inert (skip-if-no-react-dom).
- [x] 3.2 `src/tokeneconomizer-view.ts` (JSX-free presentational panel). Tests green.

## 4. Dashboard view (`src/dashboard-view.tsx`)

- [x] 4.1 Mount `<TokenEconomizerPanel>`; SSE task-event refresh + 10 s poll (single-flight reload); board columns render count + "view in Tasks" link via `boardColumnModel` (optional `onViewTasksInState` prop, URL-carried `?state=` fallback); `—` for unknown model/quota. Existing thread/motion behaviour unchanged.

## 5. Vault client and model (`src/api.ts` additive, `src/vault.ts`)

- [x] 5.1 `test/api.test.ts` extended + `test/vault.test.ts` first: body builders, parsers, backend labels, locked copy; each client function's URL/method/body and envelope classification (stubbed fetch, no network).
- [x] 5.2 Additive `api.ts` client functions (`getVaultStatus`, `listVaultKeys`, `postVaultKey`, `postVaultKeyCommand`, `deleteVaultKey`, `postVaultExport`, `postVaultImport`) + `src/vault.ts` pure model. Tests green.

## 6. Vault page (`src/vault-view.ts`)

- [x] 6.1 `test/vault-view.test.ts`: loading/failure/empty/populated renders; password inputs labelled `type="password"`; no controls without `local` scope; remove-confirm region; secret never in rendered HTML (skip-if-no-react-dom).
- [x] 6.2 `src/vault-view.ts`: `VaultView` presentational + `VaultContainer` (load status+keys, single-flight sends, secret fields cleared on settle, notices via `role="status"`). Tests green.

## 7. Registration

- [x] 7.1 `sections.ts`: `'vault'` → `LIVE_SECTION_IDS`. `fixtures.ts`: vault fixture entry removed.
- [x] 7.2 `main.tsx` additive hunk only (design D1): import `VaultContainer` + `section === 'vault'` branch passing `onNotice`. No other `main.tsx` change. Flagged for architect ratification.

## 8. Review corrections

- [x] 8.1 Board "view in Tasks" wires the clicked state into the normal Tasks filter (architect correction #96): App holds the requested state (`tasksStateRequest`) and `TasksView` seeds its filter from it once (`initialFilter` via `normalizeStateFilter`); the chips/`Clear search` control it afterwards, and ordinary Tasks navigation (sidebar/palette/`openTask`/project switch/retry) clears the request. `tasks-model.test.ts` + `tasks-view.test.ts` cover the normalization and the rendered filter; `openspec validate --strict` stays green.

## 9. Evidence and gates

- [x] 9.1 Real check: built web UI served by scratch `devweft serve` (`DEVWEFT_HOME` scratch, one project + one draft task + one seeded vault key via stdin); Playwright screenshots dashboard + vault at 390 and 1440, dark and light → `docs/research/evidence/ui-m10-05/` with README stating real vs fixture (dashboard live; vault metadata real, secret never recorded).
- [x] 9.2 Gates: `npx tsc --noEmit -p .` 0 errors; `npm run lint`; `npm run web:test`; `npm run web:build`; `npm run check` (also `CI=true`); `openspec validate m10-05-live-dashboard-vault-ui --strict`. Real exit codes recorded.
- [x] 9.3 Follow-ups recorded for the architect (not in this change's file scope): apply the Tasks state filter from `?state=` on navigation (`main.tsx`/`tasks-view.ts`); a real Setup > Agent plugins web route to link to; export "file path" contract wording vs the base64 bundle the API returns.
- [x] 9.4 Lead architect reviews, archives and updates status.
