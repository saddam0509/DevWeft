# Tasks

## 1. Shared overview view-model (packages/devweft, client-api)

- [ ] 1.1 Extend the `DashboardSeam` type and `dashboardView()` in `packages/devweft/src/api/api.ts` + `packages/devweft/src/cli/serve.ts` with the additive `overview` field (review queue age from latest `transition` to `awaiting-review` events; first-pass `{passed, decided}` from `reviews` verdicts; worker utilisation from leased/running tasks + live `capacity().workers` or null — tile stays visible, no `taskCounts` duplicate inside `overview`; free-quota headroom from `quotaView()` filtered by free price class with reported remaining or null; integrations today + 14-day trend from `integrations.merged_at`); verify with `node --test packages/devweft/src/cli/dashboard.test.ts` extended for each KPI, including the all-null honest-absence case.
- [ ] 1.2 Add the files routes (`GET /v1/projects/:id/files`, `GET .../files/preview`, `POST .../files/open`) behind `admit()` at LOCAL scope in `packages/devweft/src/api/api.ts`, delegating to a new files port; verify `node --test packages/devweft/src/api/discovery-route.test.ts`-style route tests: local-scope 200, remote principal (read, local stripped) refused 403 with no content, unadmitted refusal, escape/non-member refusal, keyset pagination/truncated.
- [ ] 1.3 Declare the user-only `editor.command` config key in `packages/devweft/src/config/schema.ts` (string, default empty, `user-only` trust like `gatewayBaseUrl`) and regenerate the published JSON Schema; verify config tests: project-file value ignored and reported, unset default, user value effective.

## 2. Project files port (packages/devweft, project-files)

- [ ] 2.1 Implement the files port (new module behind its `index.ts`, reusing `hardenedGitArgs`/`hardenedGitEnv` from `packages/devweft/src/checkout/index.ts` for every git run): `git ls-files -z --cached --others --exclude-standard` membership set, keyset pagination by last sorted path (200/page, depth 32 / scan 50 000 bounds, `truncated` named), `realpath` root containment (POSIX + Windows drive rejection), git badges from a hardened `git status --porcelain` join, and `touchedBy` from live-branch `git diff --name-only` cached by branch-head SHA plus integration records for merged tasks (change name only from stored task data, else null); verify with `node --test` on the port's co-located test over a tmp git fixture (ignored `.env` absent and unpreviewable, symlink escape refused, dirty file badged and linked, merged-task link survives branch deletion, cache hit avoids re-diff, bound named when exceeded).
- [ ] 2.2 Implement preview: membership check, open-once + `fstat` regular-file + dev/inode-vs-realpath verification, read at most 256 KiB + 1 byte, text sniff + extension allowlist, binary → `kind: binary`; raw-text scan of the whole text against `SECRET_PATTERNS` + registered vault secrets (never `scanDiffText`) and name refusal (`.env*`, `*.pem`, `*.key`, `id_*`, `*.p12`, `.npmrc`, `.netrc`) → `kind: secret` with no content, shared redactor scrub of survivors (reuse `packages/devweft/src/vault/leak-guard.ts` and `packages/devweft/src/log/redactor.ts` via their `index.ts`); verify tests cover context-line secret refusal, named-file refusal, FIFO/device refusal, TOCTOU swap refusal, truncation, binary, and traversal refusal.
- [ ] 2.3 Implement `POST …/files/open`: same membership + containment checks, refuse naming `set editor.command` while unset, spawn configured argv shell-free and detached, record an audit event (project, path, actor); verify tests cover unset refusal (nothing spawned), configured spawn with the resolved absolute path only, non-member refusal, and the audit event.

## 3. Web UI: KPI tiles and Files tab (packages/web, web-ui)

- [ ] 3.1 Replace the `overviewMetrics()` client derivation in `packages/web/src/dashboard.ts` with verbatim rendering of `dashboard.overview` in `dashboard-view.tsx` (three count tiles + five KPI tiles, `—` for null members, fraction with denominator, drill-in per tile, server trend only); verify `npm run web:test` dashboard tests incl. absent-`overview` honest absence.
- [ ] 3.2 Add the Files tab to the project detail page (`packages/web/src/project-detail-view.ts` / projects pages): keyboard tree (roving tabindex, arrows/Enter/Esc), loading/empty/error/truncated/secret states, badge glyph+text, `touchedBy` links to Tasks, "Open in editor" button POSTing to `…/files/open` (refusals naming `set editor.command` shown verbatim, no `vscode://` link); verify `npm run web:test` files-view tests plus `npm run web:build`, and unchanged strict CSP assertions.

## 4. TUI: shared model and files pane (packages/devweft, tui)

- [ ] 4.1 Consume `overview` in `packages/devweft/src/tui/dashboard.ts` + `model.ts`: render KPI values verbatim when present, keep the 404 fixture fallback labelled derived, drop client KPI derivation; verify `node --test packages/devweft/src/tui/model.test.ts packages/devweft/src/tui/app.test.ts` incl. the shared-overview-verbatim scenario.
- [ ] 4.2 Add the files pane (focus/arrow/Enter/Esc keys, loading/empty/error states, glyph+word badges, open action calling the same `POST …/files/open` endpoint — the TUI itself spawns nothing) wired to the files routes; verify co-located model tests and a PTY smoke run at 120 cols.

## 5. Validation and handover

- [ ] 5.1 Run `openspec validate project-files-and-overview --strict` and `openspec validate --all --strict`; run `npm run check` (or the targeted suites above) and record results in this file.
- [ ] 5.2 Update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` with the files surface, KPI set, shared view-model and test evidence — by the lead architect at integrate time, per repo rules. Open the GitHub issue and record its number in the proposal traceability, then archive the change only after review passes.

## Workflow follow-up

- Lead architect reviews the diff (worker utilisation settled by the security review: tile visible, capacity `—` when no probe reports), integrates, and archives the change (`openspec archive`) only after review passes and `openspec validate --all --strict` is clean.
- Owner approval is required before any new dependency, CSP change, or external publication; this change proposes none.
