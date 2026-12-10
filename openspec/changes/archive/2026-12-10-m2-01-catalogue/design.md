# Design: M2-01 Provider catalogue

## Context and ports relied on

- `models/index.ts` (ADR-021): `Candidate`, `ModelEntry`, `Overlay`,
  `eligible()` — reused, not duplicated. `catalogueCandidates()` maps the
  three layers onto exactly this shape; `provider-eligibility` is unchanged.
- `models/overlay.ts` (M1-14): `loadReviewedOverlay()` / `ReviewedOverlay*`.
  Reused as the only source of overlay rows. The catalogue never writes
  `reviewed-overlay.json` (ADR-021; living `provider-eligibility` spec).
- `store/` (ADR-017): forward-only migrations; new code lives only in
  migration version 4 plus new accessors.
- `platform/` (ADR-032, ADR-035): `DataRoots.config` anchors the owner
  snapshot file `<config>/catalogue-snapshot.json`;
  `Platform.registerOutboundDestination` registers the refresh destination;
  the doctor failure state is implemented as a catalogue-module check
  `catalogueDoctorCheck({configRoot, store})` — rendering it inside
  `devweft doctor` needs a one-line follow-up in `cli/doctor.ts`, which is
  outside this task's allowed files (see Open questions).
- `config/` (ADR-031): refresh gating reads `catalogueRefresh` if present
  (default off). NOTE: the config schema is closed (`additionalProperties:
  false`, `KEY_SPECS` in `config/schema.ts`); the schema file is NOT in this
  task's allowed files. The flag is therefore read leniently from the raw
  user config JSON by the catalogue module (unknown to `loadConfig`, treated
  as off unless exactly `true`), and registering the key in `KEY_SPECS` is
  recorded as a follow-up for the architect (see Open questions). Refresh
  still requires the explicit `devweft catalogue refresh` command.

## Layers

1. **Snapshot.** `loadSnapshotFile(path, {read?, now?})` parses the
   models.dev JSON shape (`{provider: {models: {model: entry}}}`) into
   `SnapshotEntry[]` + `snapshotAt`. Any unreadable/invalid file yields
   `catalogue_missing` / `catalogue-unreadable`, never a partial load.
   `replaceSnapshot(store, entries, atMs)` swaps rows atomically in one
   store transaction. No snapshot data is bundled in the repo (task
   constraint); tests use small synthetic fixtures in temp dirs.
2. **Live listing (port).** `LiveListing` interface:
   `list(provider: string): Promise<ReadonlySet<string>>` (model ids).
   Tests inject fixtures. `catalogueCandidates()` sets `listed` from it and
   fails closed (`listed=false`) when a provider's listing throws.
3. **Reviewed overlay.** `overlayRowsFromReviewed(entries)` maps validated
   `ReviewedOverlayEntry`s to `overlay` rows (`source='local'`,
   `verified_by=reviewedBy`). `replaceOverlay()` writes them in one
   transaction. `catalogueCandidates()` joins snapshot + listing + overlay
   (model-specific row beats provider-wide row) into `Candidate[]`, with
   `entry` merged so overlay cost/limit/tool_call override snapshot fields
   when present (M1-14 semantics). Refused/absent overlay file ⇒ no overlay
   rows, candidates carry `overlay: undefined` (⇒ `access-unverified`, the
   correct fail-closed eligibility outcome, not `catalogue_missing`).

## Store migration 4

Per archived `provider-catalogue-eligibility` design "Data model", adapted only
as stated: `catalogue_snapshot(provider, model, entry_json, snapshot_at,
PK(provider,model))` with index on `snapshot_at`; `overlay(provider, model,
access, trains_on_prompts INTEGER NULL, tos_summary, tos_source,
last_verified, source, verified_by, PK(provider,model))` with a unique partial
index on `provider WHERE model IS NULL`. SQLite has no boolean/date types:
booleans are 0/1/NULL, dates ISO text. Snapshot/overlay rows are derived
data, so no FKs. Accessors: `replaceCatalogueSnapshot`, `listCatalogueSnapshot`,
`catalogueSnapshotAt`, `replaceOverlayRows`, `listOverlayRows`.

## Refresh (opt-in only, ADR-035)

`refreshCatalogue({store, configRoot, enabled, fetchSnapshot, destination})`:
- `enabled !== true` ⇒ `{refreshed:false, reason:'refresh-not-enabled'}`,
  port never called. There is no scheduler/background path in M2-01.
- When enabled, registers `destination` (default `https://models.dev/api.json`)
  via `Platform.registerOutboundDestination` before calling the port, then
  replaces the snapshot atomically. Any port/parse failure leaves the previous
  snapshot untouched and returns `{refreshed:false, reason:'refresh_failure'}`.
- The production fetch implementation is NOT wired in tests and no network
  HTTP client is added here; the port is the seam (a real adapter is a later
  task). CLI `catalogue refresh` without the config flag is a refusal, not a
  fetch. This satisfies "never called in tests" and "no packages" (Node
  built-ins only); following ADR-021's bundled-snapshot wording over the task's
  explicit "do not bundle third-party snapshot data" constraint is recorded
  under Open questions.

## Failure states

`catalogueStatus(store)` ⇒ `'ok' | 'catalogue_missing' | 'refresh_failure'`
(plus `snapshotAt`, counts). Empty snapshot ⇒ `catalogue_missing`; a recorded
`refresh_failure` with a surviving snapshot ⇒ status `refresh_failure` while
data is still served. API maps missing ⇒ 404 `catalogue_missing`, otherwise
200 with `status` field; CLI `provider list` errors on missing; doctor check
returns `fail` on missing/unreadable. The last refresh outcome is persisted in
a `catalogue_meta(key,value)` table (migration 4) so it survives restart.

## API / CLI (read-only, with the opt-in refresh exception)

- API (`api/api.ts`, `api/types.ts`): register `GET /v1/catalogue`,
  `/v1/overlay`, `/v1/models` (scope `read`) reading the store catalogue
  accessors only; no mutation, no credentials in payloads.
- **Correction (architect review, ADR-017 single writer):** the CLI must not
  open the store. `provider list|show` and `model list` read through the GET
  routes via `cli/client.ts` (like `status`); with no controller running they
  fail with the client's "controller unreachable" error (exit 4).
  `catalogue refresh` delegates to `POST /v1/catalogue/refresh` (scope
  `local`), handled by `ServeHandler` in `cli/serve.ts`, which runs
  `catalogue.reloadCatalogueFromFiles(store, configRoot)` on the controller's
  own store. `reloadCatalogueFromFiles` therefore lives in the catalogue
  module, not the CLI. The optional `catalogueRefresh` flag is still checked
  client-side before the POST (fail fast); network refresh via the injected
  fetch port remains deferred to M2-08 and is never invoked here.

## Platform differences (ADR-023)

Snapshot/overlay files are read from the user config root on all platforms;
no POSIX mode checks are added (snapshot is public catalogue data, unlike the
owner-only reviewed overlay which keeps M1-14 checks). Paths use
`node:path.join`. Refresh destination registration is OS-independent.

## Open questions settled here

1. Bundled vs owner-supplied snapshot: living spec says "bundled with each
   release", task explicitly forbids bundling data in the repo → owner-supplied
   file under config root; delta spec modified accordingly (flagged for review).
2. `catalogueRefresh` config key: schema file out of allowed scope → lenient
   raw read, default off; registering in `KEY_SPECS` is a follow-up.
3. Doctor check wiring: `cli/doctor.ts` out of allowed scope → exported
   `catalogueDoctorCheck` in the catalogue module + CLI `catalogue status`
   reporting; doctor.ts integration is a one-line follow-up.
4. Overlay ToS fields (`tos_summary`, `tos_source`, `last_verified`) have no
   source in the M1-14 file shape → stored NULL until an upstream overlay
   schema exists; verified_by/source come from the review fields.
5. `refresh_failure` persistence needs survive-restart state → `catalogue_meta`.
6. STRICT-table PK cannot be NULL, so provider-wide overlay rows store
   `model = ''` internally (translated to `null` at the port); the unique
   partial index keys on `model = ''`.
7. Pre-existing tests hardcoding `schemaVersion === 3`
   (`store/ui-sessions.test.ts`, `store/interruption.test.ts`) fail until
   updated to 4 — outside this task's allowed files; architect to fix on
   integration.
