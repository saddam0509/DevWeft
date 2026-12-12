# Proposal: SEA embeds web UI assets so packaged `GET /` serves the SPA

## Why

ADR-019 decides the web UI is "embedded in the SEA" and ADR-020 records
embedding web UI assets in the same SEA as not yet verified — but the
shipped build never does it. `scripts/sea.ts` bundles only the CLI
entry and its sea-config carries no `assets`, while the controller
resolves the UI dist on the real filesystem
(`fileURLToPath(new URL('../../../web/dist', import.meta.url))` in
`serve.ts`, existence-checked in `api.ts`), which cannot resolve
inside the SEA blob. Ubuntu packaged-install evidence
(`docs/research/evidence/ubuntu-packaged-install-2026-12-12/EVIDENCE.md`
§4.1) proves the result: the isolated single binary bootstraps a
session (303 + `dw_session`) and answers the authenticated API, yet
`GET /` honestly returns the API `not-found` envelope — the packaged
user gets the CLI but never the local web UI that DW-003 promises,
and no layout beside the binary fixes it. The living
`repository-build` spec tolerates either answer today ("200 when
assets are embedded or the honest 404 when they are not"); this
change closes the gap so the embedded answer is the real one.

## What Changes

- `npm run sea` builds the web UI (`packages/web`, the existing
  approved Vite build) and embeds every file of its `dist` output
  into the SEA preparation blob via the sea-config `assets`
  dictionary (Node 26 built-in `node:sea`; no new dependency).
  Embedding is build-time only and transparent: the same
  `npm run sea` entry point, with the web build as an explicit step
  of the SEA build rather than a manual prerequisite.
- The controller gains an embedded-asset serving path for the
  packaged runtime: when (and only when) the process runs inside a
  SEA that carries web assets, `GET /` and its referenced hashed
  assets serve the embedded bytes with the existing strict CSP,
  cache rules, SPA fallback, traversal refusal and `admit()` gate.
  Source/npm mode keeps serving from the on-disk dist exactly as
  today; an explicit on-disk `uiDistDir` keeps its current
  precedence over the embedded source.
- When the process is not packaged, or a packaged binary was built
  without assets, behaviour is unchanged: on-disk dist when present,
  otherwise the honest API `not-found` envelope. Nothing is faked.
- The CI `sea` job and `scripts/sea-smoke.mjs` are tightened so the
  packaged `GET /` 200-with-DevWeft-title leg is required, not
  tolerated (the 404 branch is removed). `docs/operations/SEA-PACKAGING.md`
  records the embedded assets; the smoke's known-scope header note
  is deleted.
- **BREAKING**: none for source/npm mode. Packaged `GET /` changes
  from the `not-found` envelope to the SPA shell — the outcome
  ADR-019 already promises and the living `repository-build`
  scenario already admits.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `repository-build`: the single-executable requirement now requires
  the packaged build to embed the web UI assets, and the packaged
  start scenario requires `GET /` (after bootstrap) to serve the
  DevWeft UI index instead of tolerating the honest 404 envelope.
- `web-ui`: "Built assets served only when present" gains the
  packaged source — a SEA-embedded asset set counts as present for
  the same admitted, CSP'd serving, with the on-disk dist keeping
  precedence when configured, and absence in every mode keeping the
  404 envelope.

## Impact

- Affected code (implementation, later): `scripts/sea.ts`
  (web-build step + `assets` in `buildSeaConfig`), `scripts/sea.test.ts`,
  `packages/devweft/src/api/api.ts` + `types.ts` (embedded-asset
  source behind the same static branch), `packages/devweft/src/cli/serve.ts`
  (source selection at startup), `scripts/sea-smoke.mjs`,
  `.github/workflows/ci.yml` (`sea` job), `docs/operations/SEA-PACKAGING.md`.
  No public API, route, or contract-version change.
- No new dependency, licence surface, spend, install beyond the
  existing lockfile, or GitHub setting: `node:sea` is a Node 26
  built-in and Vite/React are already approved (ADR-019, ADR-028;
  OA-16 already notes "the SEA embeds the built files").
- The licence gate is unaffected in meaning: the same
  `packages/web` build produces the bytes whether served from disk
  or embedded, and `scripts/release.ts` still reads its
  bundled-packages manifest from that build.

## Out of scope

- Serving the marketing website package (`packages/website`) from
  the controller — it is a separate static-hosting artefact.
- Code signing, notarisation, artefact upload, publishing (OA-9;
  ADR-028).
- Windows/macOS-arm64 SEA CI gating (documented ADR-023 path;
  Linux CI proves the behaviour, other platforms use the same
  `node:sea` API).
- Any change to the SPA itself, the API contract, admission, CSP
  text, or the on-disk serving rules.
- Dynamic/live `getAsset` enumeration of files not present in the
  embedded set (no filesystem fallback inside the blob).

## Owner approval required

None. No new dependency, spend, install, ADR change (this change
implements ADR-019's existing decision), or GitHub setting. The
Node 26 SEA `assets` mechanism is a built-in platform feature of
the already-approved distribution shape (ADR-016/ADR-020).

## Traceability

- PRD: DW-003 (terminal-first with local web UI — the packaged
  binary must actually serve it), DW-022 (repository build/gates —
  CI must prove the packaged start including the UI shell).
- ADRs: ADR-019 (web UI embedded in the SEA, served same-origin
  behind admission with strict CSP), ADR-020 (Node 26 `--build-sea`
  ES-module SEA; notes asset embedding unverified — this change
  verifies and lands it), ADR-016 (SEA distribution shape),
  ADR-023 (platform matrix), ADR-028 (release gates).
- GitHub issue: none yet (confirm/create at apply time).
- EXECUTION.md scenarios: none (no EXECUTION.md in this repository
  checkout; scenario coverage is the living `repository-build` and
  `web-ui` specs, asserted by tests here).
- Evidence: `docs/research/evidence/ubuntu-packaged-install-2026-12-12/EVIDENCE.md`
  §4.1 (packaged `GET /` honest 404; blob-relative dist resolution
  does not resolve; beside-binary layouts probed and ineffective);
  `scripts/sea-smoke.mjs` header scope note recording the same
  limitation; archived changes
  `2026-12-10-m6-06-sea-packaging` (SEA build, asset embedding
  explicitly out of scope there) and
  `2026-12-12-m13-sea-serve-browser-boundary` (packaged serve start
  proven; `GET /` 200-vs-404 tolerated there, tightened here).
