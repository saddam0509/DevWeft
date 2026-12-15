# Tasks

## 1. Shared overview view-model (packages/devweft, client-api)

- [x] 1.1 Extend the `DashboardSeam` type and `dashboardView()` in `packages/devweft/src/api/api.ts` + `packages/devweft/src/cli/serve.ts` with the additive `overview` field (review queue age from latest `transition` to `awaiting-review` events; first-pass `{passed, decided}` from `reviews` verdicts; worker utilisation from leased/running tasks + live `capacity().workers` or null — tile stays visible, no `taskCounts` duplicate inside `overview`; free-quota headroom from `quotaView()` filtered by free price class with reported remaining or null; integrations today + 14-day trend from `integrations.merged_at`); verify with `node --test packages/devweft/src/cli/dashboard.test.ts` extended for each KPI, including the all-null honest-absence case.
- [x] 1.2 Add the files routes (`GET /v1/projects/:id/files`, `GET .../files/preview`, `POST .../files/open`) behind `admit()` at LOCAL scope in `packages/devweft/src/api/api.ts`, delegating to a new files port; verify `node --test packages/devweft/src/api/discovery-route.test.ts`-style route tests: local-scope 200, remote principal (read, local stripped) refused 403 with no content, unadmitted refusal, escape/non-member refusal, keyset pagination/truncated.
- [x] 1.3 Declare the user-only `editor.command` config key in `packages/devweft/src/config/schema.ts` (string, default empty, `user-only` trust like `gatewayBaseUrl`) and regenerate the published JSON Schema; verify config tests: project-file value ignored and reported, unset default, user value effective.

## 2. Project files port (packages/devweft, project-files)

- [x] 2.1 Implement the files port (new module behind its `index.ts`, reusing `hardenedGitArgs`/`hardenedGitEnv` from `packages/devweft/src/checkout/index.ts` for every git run): `git ls-files -z --cached --others --exclude-standard` membership set, keyset pagination by last sorted path (200/page, depth 32 / scan 50 000 bounds, `truncated` named), `realpath` root containment (POSIX + Windows drive rejection), git badges from a hardened `git status --porcelain` join, and `touchedBy` from live-branch `git diff --name-only` cached by branch-head SHA plus integration records for merged tasks (change name only from stored task data, else null); verify with `node --test` on the port's co-located test over a tmp git fixture (ignored `.env` absent and unpreviewable, symlink escape refused, dirty file badged and linked, merged-task link survives branch deletion, cache hit avoids re-diff, bound named when exceeded).
- [x] 2.2 Implement preview: membership check, open-once + `fstat` regular-file + dev/inode-vs-realpath verification, read at most 256 KiB + 1 byte, text sniff + extension allowlist, binary → `kind: binary`; raw-text scan of the whole text against `SECRET_PATTERNS` + registered vault secrets (never `scanDiffText`) and name refusal (`.env*`, `*.pem`, `*.key`, `id_*`, `*.p12`, `.npmrc`, `.netrc`) → `kind: secret` with no content, shared redactor scrub of survivors (reuse `packages/devweft/src/vault/leak-guard.ts` and `packages/devweft/src/log/redactor.ts` via their `index.ts`); verify tests cover context-line secret refusal, named-file refusal, FIFO/device refusal, TOCTOU swap refusal, truncation, binary, and traversal refusal.
- [x] 2.3 Implement `POST …/files/open`: same membership + containment checks, refuse naming `set editor.command` while unset, spawn configured argv shell-free and detached, record an audit event (project, path, actor); verify tests cover unset refusal (nothing spawned), configured spawn with the resolved absolute path only, non-member refusal, and the audit event.

## 3. Web UI: KPI tiles and Files tab (packages/web, web-ui)

- [x] 3.1 Replace the `overviewMetrics()` client derivation in `packages/web/src/dashboard.ts` with verbatim rendering of `dashboard.overview` in `dashboard-view.tsx` (three count tiles + five KPI tiles, `—` for null members, fraction with denominator, drill-in per tile, server trend only); verify `npm run web:test` dashboard tests incl. absent-`overview` honest absence.
- [x] 3.2 Add the Files tab to the project detail page (`packages/web/src/project-detail-view.ts` / projects pages): keyboard tree (roving tabindex, arrows/Enter/Esc), loading/empty/error/truncated/secret states, badge glyph+text, `touchedBy` links to Tasks, "Open in editor" button POSTing to `…/files/open` (refusals naming `set editor.command` shown verbatim, no `vscode://` link); verify `npm run web:test` files-view tests plus `npm run web:build`, and unchanged strict CSP assertions.

## 4. TUI: shared model and files pane (packages/devweft, tui)

- [x] 4.1 Consume `overview` in `packages/devweft/src/tui/dashboard.ts` + `model.ts`: render KPI values verbatim when present, keep the 404 fixture fallback labelled derived, drop client KPI derivation; verify `node --test packages/devweft/src/tui/model.test.ts packages/devweft/src/tui/app.test.ts` incl. the shared-overview-verbatim scenario.
- [x] 4.2 Add the files pane (focus/arrow/Enter/Esc keys, loading/empty/error states, glyph+word badges, open action calling the same `POST …/files/open` endpoint — the TUI itself spawns nothing) wired to the files routes; verify co-located model tests and a PTY smoke run at 120 cols. — delivered with R-U05b TUI rebuild 2026-12-15

## 5. Validation and handover

- [x] 5.1 Run `openspec validate project-files-and-overview --strict` and `openspec validate --all --strict`; run `npm run check` (or the targeted suites above) and record results in this file.

  Worker evidence (c80093f1, 2026-12-15): `npm run -s typecheck` clean; `node --test` on the port + route + dashboard + config suites — 44 pass; `packages/devweft/src/tui/model.test.ts` 75 pass, `app.test.ts` 26 pass; `npm run web:test` 659 pass / 5 skipped / 0 fail; `npm run web:build` built; `openspec validate` change + `--all --strict` clean (76 items). Real tmp-repo run: `.env` refused 404 (not listed, indistinguishable), escaping symlink refused 404, FIFO refused 404, traversal refused 404, secret-bearing file `kind: secret`, normal file previews, 300 KiB file truncates at 256 KiB, `editor.command = /bin/true` open spawns and writes a `file-opened-in-editor` audit event. Open note for review: the review-queue age in the dashboard tests is asserted as "measured from the transition event" bounded small, because `appendEvent` stamps insert time (no backdate path exists) — the derivation itself is unchanged.

  Security review round (2026-12-15, all 7 items addressed with regression tests):
  1. Editor spawn: async 'error' handled — the audit event is written only after the child 'spawn' event; a failed start records `file-open-failed` and returns 'editor failed to start' (tests: missing binary via real spawn + seam error, no opened-audit).
  2. Git option injection: revisions are resolved SHAs only (40-64 hex), `--end-of-options` before every revision, `hardenedGitArgs(..., {diff:true})` for diffs (tests: targetBranch `--output=<victim>` writes nothing; malformed mergeSha payload runs zero diffs).
  3. `isSecretName` also applied to the resolved realpath (test: tracked `notes.txt` symlinked to `.env` → `kind: secret`).
  4. Basename lowercased before the name checks (test: `.ENV`, `ID_RSA.txt`, `KEY.PEM`).
  5. Merge diffs capped like branches (`FILES_MAX_MERGE_DIFFS`), failed diffs cached (test: failing mergeSha diff runs once across two listings), events read bounded newest-first (`FILES_MAX_EVENTS_READ` = 20,000).
  6. Preview open uses `O_NOFOLLOW` where defined and re-checks containment via `/proc/self/fd/N` on Linux (non-Linux keeps dev/inode verification only, commented `shortcut:`; test: symlink swapped in after resolution refused).
  7. `writeProjectFilesError` shows details only for `ProjectFilesError`; anything else gets the generic internal text with details to the server log only (test: plain-Error seam throwing an absolute path — wire message contains no path).
  Re-verified: typecheck clean; port+route+dashboard+config 53 pass; `web:test` 659 pass; `npm run check` 2322 pass / 29 skipped / 0 fail.

  Re-review round 2 (2026-12-15, all 3 items addressed):
  1. Tail read made real: `listEvents` gained a `newestFirst` option (id DESC) in `store/types.ts` + `store.ts`, tested in `store/events.test.ts` (limit 2 over 6 events returns the newest pair); the port reads `{ limit: FILES_MAX_EVENTS_READ, newestFirst: true }`. Test: 20,050 filler events then an `integration-recorded` event — `touchedBy` still links the merged task after its branch is deleted.
  2. Swap seam: the port gained a `beforePreviewOpen` seam invoked after member resolution and before the open; the item-6 test now swaps the tracked file for an outside symlink via that seam and the fd re-check (O_NOFOLLOW ELOOP, caught as not-found) refuses it.
  3. Spawn wait timeout: `EDITOR_SPAWN_TIMEOUT_MS` (5 s, overridable via `spawnTimeoutMs`) bounds the spawn/error wait; on timeout the child is killed, `file-open-failed` is audited, and `{ ok: false }` returns. Test: silent seam child with a 120 ms budget — killed, one failure audit, zero opened audits, no hang.
  Re-verified: typecheck clean; `projectfiles/index.test.ts` 17/17, `api/project-files-route.test.ts` 6/6, `store/events.test.ts` 7/7; `web:test` 659 pass / 5 skipped; `npm run check` 2325 pass / 29 skipped / 0 fail.
- [x] 5.2 Update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` with the files surface, KPI set, shared view-model and test evidence — by the lead architect at integrate time, per repo rules. Open the GitHub issue and record its number in the proposal traceability, then archive the change only after review passes. — status refreshed at R-U02b/U05b integrate 2026-12-15

## Workflow follow-up

- Lead architect reviews the diff (worker utilisation settled by the security review: tile visible, capacity `—` when no probe reports), integrates, and archives the change (`openspec archive`) only after review passes and `openspec validate --all --strict` is clean.
- Owner approval is required before any new dependency, CSP change, or external publication; this change proposes none.
