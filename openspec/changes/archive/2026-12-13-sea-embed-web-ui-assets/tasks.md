# Tasks

Implementation branch per ADR-028: `task/sea-embed-web-ui-assets`
(from this spec branch's base). No new dependency at any point;
`node:sea` is a Node built-in. Tests-first where the change owns
behaviour: each group lands the tests its own work calls for.

## 1. Embedded asset source port (web-ui)

- [x] 1.1 Add the `UiAssetSource` port and the embedded serving branch in `packages/devweft/src/api/api.ts` + `packages/devweft/src/api/types.ts` (injectable via `ApiServerOptions` beside `uiDistDir`; admission, CSP, cache, SPA-fallback, traversal and GET/HEAD rules identical to `serveUiFile`; per-request `getAsset`-style reads behind the port, never `getRawAsset`). Verify: new tests in `packages/devweft/src/api/web-ui.test.ts` with an injected in-memory fake source — admitted `GET /` serves embedded `index.html`; hashed asset and HEAD serve from the fake; unadmitted requests receive no bytes; traversal and missing-extensioned-asset requests receive the 404 envelope; extensionless path falls back to `index.html`; explicit on-disk `uiDistDir` still wins over the fake source — all pass with `node --test packages/devweft/src/api/web-ui.test.ts`, and the existing on-disk tests in that file pass unchanged.
- [x] 1.2 Add the real `node:sea` adapter for the port in exactly one module under `packages/devweft/src/api/` (guarded by `isSea()` before any `getAssetKeys()` call; key set captured once at construction; no `node:sea` import anywhere else in `api/`), and export it through `packages/devweft/src/api/index.ts`. Verify: `grep -rn "node:sea" packages/devweft/src/api` shows only the adapter; a unit test constructing the source outside a SEA yields "no embedded source" (never throws); `node --test packages/devweft/src/api/*.test.ts` passes on Node 24 with no installed packages.
- [x] 1.3 Wire the source selection in `packages/devweft/src/cli/serve.ts` (`runServe` UI block): explicit `uiDistDir` → on-disk default dist → embedded source, preserving the existing `null`-disables rule; pass the source to `createApiServer` only when the on-disk selection is absent. Verify: `node --test packages/devweft/src/cli/serve-dispatch.test.ts packages/devweft/src/cli/serve-release-wiring.test.ts` passes, and a disposable-home source-mode `serve` still serves `GET /` from the on-disk dist when present and the 404 envelope when absent (record both curl results).

## 2. SEA build embeds the web assets (repository-build)

- [x] 2.1 Extend `buildSeaConfig` in `scripts/sea.ts` to accept the asset map (`assets` key→absolute-path dictionary, sorted deterministic keys), and add the dist walk that enumerates `packages/web/dist` files as POSIX-relative keys excluding dot-directories (e.g. `dist/.vite/`). Verify: pure-function tests in `scripts/sea.test.ts` — config shape with and without assets, walk over a fixture tree returns sorted keys such as `index.html` and `assets/index-<hash>.js` and excludes `.vite/bundled-packages.json`; `node --test scripts/sea.test.ts` passes install-free (existing eight tests unchanged in behaviour).
- [x] 2.2 Add the transparent web-build step to `buildSea` in `scripts/sea.ts` (step 0, argument-array spawn of the existing Vite web build; failure exits non-zero before any artefact is written, naming the web-build output; success embeds every walked file). Verify: with the web build tooling made unavailable, `node scripts/sea.ts` exits non-zero and writes no binary or `SHA256SUMS`; with tooling present (Node 26, `npm ci` done), `npm run sea` exits 0 and the written `dist/sea-config.json` contains an `assets` entry for `index.html`.
- [x] 2.3 Extend the end-to-end leg of `scripts/sea.test.ts` (still skipping cleanly without Vite/Node 26): build into a temp dir, then assert the binary alone — copied to an empty temp directory — starts `serve` in a disposable home, exchanges the bootstrap ticket, and answers `GET /` (200, `<title>DevWeft</title>`) and one referenced hashed asset (200) with the session cookie. Verify: `DEVWEFT_SEA_NODE=<node26> node --test scripts/sea.test.ts` passes, including the new leg, and no `packages/web/dist` beside the copied binary was needed.

## 3. Smoke harness and CI (repository-build)

- [x] 3.1 Tighten `scripts/sea-smoke.mjs`: remove the 404-tolerant `GET /` branch and the header scope note; require `GET /` 200 with `<title>DevWeft</title>` and one hashed-asset 200 after bootstrap; keep stop-only-its-child and no-secret-echo properties. Verify: against a freshly built SEA (Node 26) the harness prints `sea-smoke: OK` and exits 0; against a deliberately asset-less binary (built by temporarily disabling the embed step) it exits non-zero naming the `GET /` leg.
- [x] 3.2 Confirm `.github/workflows/ci.yml` `sea` job needs no new step (it already runs `node scripts/sea-smoke.mjs ./dist/devweft`); if a step must change, keep node-version 26, no upload step, and the workflow's read-only permissions. Verify: the job definition still builds with `npm run sea`, never uploads, and the smoke step is present after `--version`/`doctor --json`.
- [x] 3.3 Update `docs/operations/SEA-PACKAGING.md`: record the web-build step and the embedded `assets` in the build-steps list, and that packaged `GET /` serves the UI from the binary alone. Verify: every command in the doc still runs as written (`npm ci`, `npm run sea` on Node 26, `./dist/devweft version`).

## 4. Validation and handover

- [x] 4.1 Run the targeted deterministic tests for changed behaviour (`packages/devweft/src/api/web-ui.test.ts`, `scripts/sea.test.ts`, `packages/devweft/src/cli/serve-dispatch.test.ts`), then `npm run check`; record results in this file. Verify: `npm run check` exits 0 (or record any pre-existing failure with its untouched file named). Recorded (impl-sea-ui-assets, Node 26.15.0): targeted four-file run (web-ui + sea + serve-dispatch + serve-release-wiring) 41/41 pass; `npm run check` exit 0 (boundary check ok; 2056 tests, 2031 pass, 0 fail, 25 skipped); `npm run lint` exit 0; `npm run typecheck` shows 4 pre-existing errors in the untouched `packages/devweft/src/cli/serve.test.ts` (present on base b071492; no errors in changed files).
- [x] 4.2 Run `openspec validate sea-embed-web-ui-assets --strict`; verify exit 0 with no warnings, then `openspec validate --all --strict` clean. Recorded: `Change 'sea-embed-web-ui-assets' is valid` (exit 0); `--all --strict` 47 passed, 0 failed.
- [x] 4.3 Update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` with the change, evidence (packaged `GET /` 200 from the binary alone), and remaining gaps; verify both files name this change and the strict-validate result.

## Workflow follow-up

- Archive the change only after architect review passes and `openspec validate --strict` succeeds; then rerun `openspec validate --all --strict`.
- Confirm the main specs in `openspec/specs/repository-build/spec.md` and `openspec/specs/web-ui/spec.md` reflect the archived deltas.
- Confirm or create the GitHub issue number at apply time and record it in the proposal traceability if created.
