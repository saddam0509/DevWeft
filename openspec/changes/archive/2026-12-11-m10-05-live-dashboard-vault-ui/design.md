# Design: M10-05 Live dashboard, TokenEconomizer panel and vault page (web)

## Context and contracts

All backend routes exist and are unchanged (ADR-017 single writer: the web page only calls the loopback API with the session cookie; mutations check the admitted Principal server-side, including the vault human-principal gate).

- `GET /v1/dashboard` (read) → `{ agents, taskCounts, providers, recentEscalations, freeRuns, paidRuns, tokenEconomizer? }` (UX-API-CONTRACTS.md; DashboardSeam in `packages/devweft/src/api/api.ts`). Absent seam → 501 envelope; failing seam → 503. Note the live builder only puts `leased`/`running` tasks in `agents`, so `taskCounts` carries states with no cards (e.g. `draft`) — the board bug this change fixes.
- `GET /v1/vault/status` → `{ backend, detail, locked }`; `GET /v1/vault/keys` → `{ keys: VaultKey[] }` (metadata only; `fingerprint` is last-4). `POST /v1/vault/keys {provider,label,account?,secret,expiresAt?}` → 201 `{key}`. `POST /v1/vault/keys/:id/commands {command:'verify'|'rotate'|'set-reminder',secret?,remindAt?}` → `{key,result?}`. `DELETE /v1/vault/keys/:id` → `{removed:true}`. `POST /v1/vault/export {passphrase}` → `{file}` (a base64 encrypted bundle per the contract and `exportBundle()` — **not** a filesystem path). `POST /v1/vault/import {file,passphrase}` → `{imported,skipped}`.
- SSE: `GET /v1/events` streams stored events as JSON per message (the Logs view already consumes it). Event kinds include `attempt-launched`, `attempt-exited` etc.; there is no dedicated "task event" kind, so the dashboard refreshes on **any** parsed SSE message — task lifecycle changes are the only events that alter the dashboard, and the 10 s poll is the safety net.

## Decisions

### D1 — File plan, and the one additive `main.tsx` hunk

Allowed: `dashboard-view.tsx`, `dashboard.ts`, `fixtures.ts`, new `vault-*.ts(x)` / `tokeneconomizer-*.ts(x)`, additive registration in `sections.ts` (+ `shell.tsx`/`section-icons.ts` if needed), additive client functions in `api.ts`, their tests, evidence, this change.

The vault has **no mount point** without touching `main.tsx`: the section switch (`if (section === '…')`) and the `isLiveSection` placeholder fallback both live there, and `main.tsx` is not in the allowed list. A vault page that cannot be reached is worse than one additive hunk, so this change makes exactly two additive edits in `main.tsx`: import `VaultContainer` from the new vault module and add `if (section === 'vault') return <VaultContainer … />;` before the placeholder fallback. Nothing else in `main.tsx` changes. Flagged here and in tasks.md for the lead architect to ratify or relocate. `shell.tsx` needs no change (the vault nav item/icon already exist); `section-icons.ts` is untouched.

Module split follows the existing house pattern (JSX-free `.ts` views so `node --test` can server-render them; `.tsx` only where the file already is one):

| File | Contents |
|---|---|
| `src/dashboard.ts` (edit) | `TokenEconomizerRow` type + `Dashboard.tokenEconomizer?`; `loadDashboard()` semantics changed (D2); `isTaskEventRefresh` predicate + `DASHBOARD_POLL_MS = 10000` + `dashboardRefreshDelay` pure helpers (D3); `boardColumnModel()` pure column model (D4); new state labels (`draft`, `leased`, `blocked`). |
| `src/dashboard-view.tsx` (edit) | Mount `<TokenEconomizerPanel>`; SSE + 10 s refresh wiring; board column renders count + "view in Tasks" link (D4); `—` for unknown agent model/role/elapsed; KPI `—` handling stays via the model. Props gain optional `onViewTasksInState?` and `onNavigateSection?` (see D5). |
| `src/tokeneconomizer-view.ts` (new, JSX-free) | Pure presentational panel: `TokenEconomizerPanel({ rows })` renders the table (project, host, sessions, effective tokens, overhead tokens, facts injected, nudges, proposal count) + the fixed text "proposals are never applied automatically"; empty/absent → calm empty state with a "Setup > Agent plugins" link and the CLI hint `devweft setup plugins`. Never computes savings. |
| `src/vault.ts` (new) | Wire types (`VaultStatusView`, `VaultKeyView`, `ConnectionTestResultView`), request-body builders (`addKeyBody`, `verifyKeyBody`, `exportBody`, `importBody`) and response parsers, backend/locked copy helpers. Pure; no fetch. |
| `src/vault-view.ts` (new, JSX-free) | `VaultView(props)` presentational component (props in, callbacks out) + `VaultContainer` (stateful: loads status+keys, single-flight sends, confirm state, forms). Loading/empty/error/success states; password inputs; confirm dialog for remove; export/import sections. |
| `src/api.ts` (additive) | `getVaultStatus`, `listVaultKeys`, `postVaultKey`, `postVaultKeyCommand`, `deleteVaultKey`, `postVaultExport`, `postVaultImport` — all through the existing envelope classification. |
| `src/sections.ts` (additive) | `'vault'` added to `LIVE_SECTION_IDS`. |
| `src/fixtures.ts` (edit) | Vault fixture entry removed (section is live now). |
| `src/main.tsx` (additive only) | Import + one `section === 'vault'` branch (D1). |
| `styles.css` — **not editable** | No new CSS. Reuse `.panel`, `.tasks`, `.btn-primary`, `.note`, `.empty-state`, `input`/`button` base styles, `.state-chip`. New panels use existing classes only; the vault forms lay out with existing list/flex classes. If a layout truly needs a class, it must already exist — none is added. |

### D2 — `loadDashboard()` failure semantics

Task text: "Remove the fixture fallback once the route answers and keep the honest banner only for a 404 or 501."

- 200 + valid body → `{ok:true, source:'live'}`.
- 404 → `{ok:true, source:'fixture'}` (banner). **501** (`not-implemented` envelope, unwired seam) → `{ok:true, source:'fixture'}` (banner) — new.
- Network failure (fetch throws) → `{ok:false, failure: unreachable}` — **no longer fixtures**. Rationale: presenting stale sample data while the controller is down is exactly the dishonesty the banner exists to prevent; the classified unreachable state with Retry is the honest surface (spec: "Failure states are explicit"). This changes one existing test expectation ("a network failure falls back to fixtures") — updated in this change with a scenario citation.
- Other statuses / envelope errors / malformed 200 body → `{ok:false, failure}` (unchanged).
- The fixture constant `DASHBOARD_FIXTURE` stays (404/501 path); its banner copy becomes "the live `GET /v1/dashboard` route is not available yet (404/501)".

### D3 — Refresh: SSE task events + 10 s poll

`DashboardView` gains a refresh effect:

- Poll: `setInterval(10000)` (`DASHBOARD_POLL_MS`) re-runs the load; on success replaces data/source, on failure keeps last data and sets `failure` only when there is no data yet (no flicker to a full-page error mid-session; the connection pill already signals reachability).
- SSE: `new EventSource('/v1/events')`; on each message, parse JSON and refresh **iff** `isTaskEventRefresh(event)` is true. Predicate (pure, in `dashboard.ts`): a parsed object whose `kind` is absent/non-string, or starts with `attempt-`, or is a task-lifecycle kind — concretely: refresh when `kind` contains `task` or `attempt` or the payload has a `taskId`, and also refresh on unparseable/non-object messages? No — be precise: refresh when the parsed value is an object and (`typeof kind !== 'string'` is false → check substrings) … Final rule: refresh iff the message parses to an object AND (`kind` is a string containing `task` or `attempt`, OR `taskId` is a non-empty string in the event or its payload). Anything else is ignored. `source.onerror` does nothing (EventSource auto-reconnects; the poll covers gaps).
- Both paths funnel into the same `reload()` used by the existing Retry button; single-flight via a ref so overlapping loads collapse.
- Reduced motion: nothing new animates; the existing thread/motion guards are untouched.

### D4 — Board columns: count + "view in Tasks" (the architect fix)

Pure model `boardColumnModel(data)` in `dashboard.ts` returns per state: `{ state, label, count, agents, kind: 'cards' | 'link' | 'empty' }` where:

- `count > 0` and `agents.length === 0` → `link`: render "`<count>` tasks — view in Tasks" (a real `<a href="/#tasks?state=<state>">`? No — an in-app navigation: a `<button>` calling `onViewTasksInState(state)` when provided, else an anchor to `#/tasks` … see D5). Never "No tasks in this state."
- `count === 0` (or state present only via agents with count 0) and no agents → `empty`: "No tasks in this state." (kept, now truthful).
- agents present → `cards` (existing rendering, unchanged).

`STATE_LABELS` gains `draft: 'Draft'`, `leased: 'Leased'`, `blocked: 'Blocked'` (the live builder emits `leased`; tasks carry `draft`/`blocked`). Note the existing test asserts every label `!==` its key — `draft`→`Draft` passes.

### D5 — Navigation contract for the board link and the plugin link

`main.tsx` is not editable beyond D1, and `TasksView` keeps its filter in local state (no URL param today). So:

- `DashboardView` gains an optional prop `onViewTasksInState?: (state: string) => void`. When present, the column link is a `<button>` invoking it; the architect (or a follow-up task that may edit `main.tsx`/`tasks-view.ts`) wires it to section=tasks + filter=state. When absent, the link renders as an anchor `<a href="?section=tasks&state=<state>">` so the intent is recorded in the URL and it still navigates. `main.tsx`'s D1 hunk passes `onViewTasksInState` that switches section to `tasks` (state filter application is the follow-up; recorded in tasks.md as an open question for the architect, not silently dropped).
- TokenEconomizer empty state: text "TokenEconomizer is not reporting yet. Enable it under Setup > Agent plugins" + the link is `href="#/settings"`? There is no Setup section in the web shell (12 sections: …Settings is a placeholder). Honest approach: render the text with an inline `<code>devweft setup plugins</code>` CLI hint and a link-styled anchor `href="#setup-plugins"` labelled "Setup > Agent plugins" — the anchor target does not exist yet, so instead render it as text + CLI hint only, and record in the open questions that the Setup page does not exist in the web UI yet. The task says "linking to Setup > Agent plugins"; a dead anchor that goes nowhere is worse than the CLI hint. Decision: `<a href="/#/settings">Setup &gt; Agent plugins</a>` is wrong too (Settings ≠ setup plugins). Final: the empty state shows the words "Setup > Agent plugins" as the link label pointing at the CLI hint anchor `#tokeneconomizer-setup` on the same panel with the `devweft setup plugins` command — labelled honestly. Architect to rule if a real route appears in a later wave.

### D6 — Vault page behaviour

Container state machine (in `vault-view.ts`): `loading | ready{status, keys} | failure{FailureState}` plus per-action `sending` flags and single-flight refs (mirroring PluginsContainer).

- **Status panel**: backend kind label map (`secret-service` → "Secret Service (OS keychain)", `keychain` → "macOS Keychain", `dpapi` → "Windows DPAPI", `encrypted-file` → "Encrypted file", `unavailable` → "Unavailable") + `detail` text; locked → a visible "Locked" chip + note "set `DEVWEFT_VAULT_PASSPHRASE` …" when backend is `encrypted-file` and locked.
- **Keys list**: table/list rows: provider, label, fingerprint (last-4, e.g. `…a9F2`), added (`createdAt` via `RelativeTime`-style absolute tooltip using `time.ts` helpers), account (`—` when null), last verified (`—` / ok / failed from `lastVerifiedOk`). Empty → contextual empty state: "No keys in the vault yet" + hint `devweft key add <provider> --label <label>`.
- **Add form**: provider (text, required), label (text, required), account (text, optional), secret (**`type="password"`, `autocomplete="new-password"`**, required), expires (date input, optional → ISO string). Submit disabled while sending or when required fields are blank. On success: clear the secret field immediately, reload keys, show a status notice with the new key's last-4 only. On failure: show the server message; the secret field is cleared either way (never retained in state after submit).
- **Verify**: per-key button → `POST …/commands {command:'verify'}`; shows `result.detail` ("unknown — connection test not available yet" for the stub) and reloads the row. No secret is sent for verify.
- **Remove**: per-key button opens an inline confirm ("Remove key `<label>` (`…last4`)? This cannot be undone." + Confirm removal / Cancel, `role="alertdialog"`-adjacent `role="dialog" aria-modal` is overkill inline — use a labelled region with focus moved to Cancel). Confirm → single DELETE; success reloads; failure shows the server message.
- **Export**: passphrase password field (required) + button → `POST /v1/vault/export {passphrase}`. Per task text "show the file path only": the API returns a base64 bundle string, not a path (contract + `exportBundle()` agree). The page therefore shows the bundle in a read-only textarea labelled "Encrypted vault bundle — save this to a file" plus a Download link (`data:` URI? CSP `default-src 'self'` allows same-origin navigation; a `blob:` download URL is generated at runtime — blob URLs are not fetched from network and `connect-src` is not involved; `img-src`/`default-src 'self'` governs navigation to blob: for download attributes it is allowed in practice, but to stay CSP-conservative the page offers copyable read-only text only, and says to save it via the CLI: `devweft key export --out <file>`). **Never** show the bundle in any log/toast. This deviation from "show the file path" is forced by the real API shape and is recorded as an open question below.
- **Import**: bundle textarea (paste) + passphrase password field → `POST /v1/vault/import {file, passphrase}`; success notice: "Imported N key(s), skipped M." File-picker import is out of scope (no file-read helper exists; paste is the honest web equivalent of the CLI's file argument).
- **Secrets never echoed**: form state holds the secret only between typing and submit; it is cleared on settle (success or failure), never rendered back, never put in a URL, never stored (no localStorage). The view test asserts the seeded secret string does not appear in rendered HTML after submit handling and that request bodies carry it exactly once.
- **Scope gate**: vault mutations require `local` scope + human principal server-side. The page mirrors Plugins: it reads `sessionScopes()`; without `local` it renders the lists read-only with the note "Your session cannot change the vault (needs local scope). Keys are shown for review only." and renders no add/verify/remove/export/import controls. (The web UI cookie session is admitted as local today, so in practice controls show; the gate is still honoured and tested.)

### D7 — Unknown values

`—` everywhere a value is null/absent: agent model (empty string from the builder when no lease/launch owner), role (already nullable), elapsed (`elapsedLabel` returns `—`), provider quota already renders "quota unknown" → change display to `quota —`? Keep existing "quota unknown" text (it is explicit, not a guessed value) — but the task says unknown values show `—`. Compromise pinned by test: quota null → `—` with `aria-label="quota unknown"`. Vault account/lastUsed/lastVerified null → `—`. TokenEconomizer numeric fields from the API are numbers; a missing/non-number field (defensive parse) → `—`. No savings arithmetic anywhere: the panel renders fields verbatim.

### D8 — Accessibility, responsive, motion

- All controls are native `<button>`/`<input>` with `<label htmlFor>`; password fields labelled "Secret" / "Export passphrase" / "Import passphrase". Focus ring comes from the global `:focus-visible` rule. Dialog/confirm regions labelled; Escape cancels confirms; focus returns to the invoking button.
- Landmarks already from the shell (header/nav/main); each panel gets `aria-labelledby` to its heading (h2 page title once, h3 sections — matching dashboard).
- Live region: action outcomes render in a `role="status"` notice (existing pattern).
- Responsive: lists use `.tasks` flex-wrap rows (wrap at 390 px); tables are avoided for vault keys (list rows) so no table→card CSS is needed; forms stack full-width. Verified at 390/1024/1440 by Playwright (evidence), both themes via `devweft-theme` seeding.
- Motion: no new animation; reduced-motion is inherited (no transitions added).

## Open questions settled here

- Export return value: task says "show the file path only", API returns a base64 bundle → show the bundle text for saving + CLI hint; never a fabricated path. (Architect: confirm or amend contract in a later wave.)
- "Setup > Agent plugins" link target does not exist in the web shell → CLI hint + labelled text (D5).
- `main.tsx` additive hunk (import + one branch) is technically outside the allowed-files list but is the only way the page is reachable → flagged for architect ratification (D1).
- Tasks state-filter application on navigation needs `main.tsx`/`tasks-view.ts` edits → follow-up recorded in tasks.md; this change ships the link + URL-carried state.

## Tests (TDD, node:test, install-free)

Web tests run under `node --test test/**/*.test.ts` with stubbed fetch (no network, no DOM lib needed for the JSX-free modules; server-render via react-dom when available, skipping with a reason otherwise — existing `deps.ts` pattern).

- `test/dashboard.test.ts` (extend): 501 → fixture banner source; network failure → unreachable failure (changed expectation); `boardColumnModel` link/empty/cards kinds; `isTaskEventRefresh` predicate; `DASHBOARD_POLL_MS === 10000`; tokenEconomizer row parse (absent vs present); new state labels exist.
- `test/tokeneconomizer-view.test.ts` (new): renders rows with all fields + "proposals are never applied automatically"; absent/empty → empty state with Setup > Agent plugins text + CLI hint; a row with a toolpruneProposal shows its count; output contains no "savings"/"saved" figure; unknown numeric → `—`; malicious projectId renders escaped (server-render, skip-if-no-react-dom).
- `test/vault.test.ts` (new): body builders (add omits empty account/expires; verify body is exactly `{command:'verify'}`; export/import bodies); parsers (status/keys tolerance); backend label map; locked copy.
- `test/vault-view.test.ts` (new): server-rendered states — loading skeleton text, failure panel with server message + Retry, empty keys contextual copy + CLI hint, populated list shows provider/label/fingerprint/added and **not** any secret, password inputs have `type="password"` and labels, no mutation controls without `local` scope, remove confirm region renders on demand. Skip-if-no-react-dom for render tests.
- `test/api.test.ts` (extend): each new client function's URL/method/body (stubbed fetch), envelope failure classification, DELETE sends no body.
- `test/sections` coverage: extend an existing test or add to `vault.test.ts` — `isLiveSection('vault') === true`; `sectionFixture('vault') === undefined`.

Browser evidence (Playwright, global install `~/.cache/ms-playwright/chromium-1255`): scratch `DEVWEFT_HOME` + `devweft serve --port` from the built `packages/web/dist`; seed one project + one draft task via the CLI, add one vault key via `devweft key add` (secret via stdin, never argv; value never recorded in evidence), capture dashboard + vault at 390 and 1440, dark and light, into `docs/research/evidence/ui-m10-05/` with a README stating what is real (live serve, real vault backend on this host) vs fixture (none — dashboard is live; vault keys are the seeded real key's metadata only). Screenshots must not contain the secret.

## Risks

- `main.tsx` hunk rejected by the architect → vault page unmounted (sections.ts would need reverting too); the change is structured so the hunk is trivially removable and the vault modules still test green standalone.
- SSE `EventSource` in tests: none — the predicate is pure and unit-tested; the wiring is exercised only in the Playwright run.
- Export bundle shown in a textarea is copyable by shoulder-surfing; it is encrypted under the passphrase (the same trust as the CLI's file), and the page never triggers a download that could leak via history. Acceptable; noted in the UI copy ("anyone with this bundle and the passphrase can read your keys").
