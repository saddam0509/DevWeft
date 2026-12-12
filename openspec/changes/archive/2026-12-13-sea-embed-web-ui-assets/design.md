# Design: SEA embeds web UI assets so packaged `GET /` serves the SPA

## Context

See proposal.md for motivation and evidence. Current state, verified
in source at base `10e727c` (docs/foundation):

- `scripts/sea.ts` bundles `packages/devweft/src/main.ts` to one ES
  module with Vite, writes a sea-config with only
  `main`/`output`/`mainFormat`/`disableExperimentalSEAWarning`
  (`buildSeaConfig`, lines 70-72), generates the blob with
  `node --experimental-sea-config`, injects with Node 26
  `--build-sea`, and writes `SHA256SUMS`. No `assets` are embedded.
- The controller's only static source is a filesystem directory:
  `runServe` resolves `../../../web/dist` relative to
  `import.meta.url` (`cli/serve.ts:4443-4446`, existence-checked),
  passes `uiDistDir` to `createApiServer`, which re-checks
  `index.html` (`api/api.ts:936`) and serves via `serveUiFile`
  (`api.ts:839-900`) behind `admit()` at read scope (`api.ts:1283-1311`).
  Inside the SEA blob that relative path names a nonexistent
  filesystem location, so packaged mode runs with
  `uiDistDir: null` and falls through to the 404 envelope —
  EVIDENCE §4.1, reproduced in `scripts/sea-smoke.mjs` (lines 75-91,
  currently tolerating 200 or 404).
- `node:sea` is already imported in this codebase:
  `execution/index.ts:11` imports `isSea` (with an `isSea?` injectable
  override pattern, lines 231-249, 405-460, covered by
  `mcp-launch.test.ts` / `l1-paths.test.ts`).
- Node 26.15.0 (the SEA build runtime, ADR-020) documents the
  mechanism: sea-config `assets` is a key→path dictionary read at
  blob-generation time; the injected script retrieves bytes with
  `sea.getAsset(key[, encoding])`, enumerates with
  `sea.getAssetKeys()` (throws `ERR_NOT_IN_SINGLE_EXECUTABLE_APPLICATION`
  outside a SEA — probed locally on Node v26.15.0), and gates with
  `sea.isSea()`. Stability 1.1 (active development). A newer
  virtual-filesystem mode (`useVfs`, added v26.9.0, stability 1.0
  "early development") would expose assets through `node:fs` and
  mount the main script itself in the VFS.

Constraints (ADR-016/019/020/023/028/029, DW-003/022): no new
dependency (owner approval) — `node:sea` is a built-in and Vite is
already approved; every external dependency sits behind a
DevWeft-owned port, so the API module must not grow a raw
`node:sea` import of its own — `execution/index.ts` already imports
`isSea` directly behind `mcpLaunchCommand`, which is the existing
tolerated pattern for this built-in, but for a *serving source* the
cleaner adherence is a small injectable port owned by the api
module with the `node:sea` calls confined to one adapter at the
`cli`/`api` seam; tests stay install-free on Node 24 (the
repository-build spec), so unit tests must inject a fake asset
source exactly as `web-ui.test.ts` injects a fixture dist today;
unsigned artefact, nothing uploaded; Linux, macOS and Windows all
considered (ADR-023).

## Goals / Non-Goals

**Goals:**

- `npm run sea` embeds the complete `packages/web` build output
  (`index.html` plus hashed assets) into the single executable, so
  the packaged binary alone — copied to an empty directory — serves
  the SPA at `GET /` after UI bootstrap.
- The embedded set is served through the existing static branch
  with identical guarantees: `admit()` read scope first, strict
  `UI_CSP`, GET/HEAD only (405 otherwise), SPA fallback for
  extensionless paths, 404 envelope for missing extensioned assets
  and for traversal, `no-cache` for html / immutable for hashed
  assets, `nosniff`.
- Source/npm mode is byte-for-byte unchanged: on-disk dist when
  present (explicit `uiDistDir` still wins), envelope otherwise.
- CI's `sea` job proves the packaged `GET /` 200 leg from the
  binary alone and fails on the 404 envelope.

**Non-Goals:**

- The `useVfs`/`vfsArchive` filesystem mode (rejected below).
- Extracting embedded assets to a temp/dist directory at runtime
  (rejected below).
- Serving `packages/website`, code signing, uploading (proposal
  out-of-scope list).

## Decisions

### D1: One asset key per file, enumerated at build time

The SEA build walks the built web output tree and puts one
`assets` entry per file, keyed by its dist-relative POSIX path
(`index.html`, `assets/index-<hash>.js`, …). Deterministic key
order (sorted) so the sea-config is reproducible. At runtime the
embedded source is addressed by those keys:
`getAssetKeys()` for presence/enumeration, `getAsset(key)` for
bytes. The map is enumerable (`getAssetKeys`, Node ≥24.8/22.20 —
ahead of the Node 26 SEA runtime requirement), so no manifest
asset needs to be invented, and no key is ever a filesystem path.

### D2: A `UiAssets` port in the api module; `node:sea` confined to one adapter

Introduce a small DevWeft-owned port in `packages/devweft/src/api/`
(e.g. `UiAssetSource` with `has(key)`, `read(key)`, and the served
root semantics the static branch needs: `index.html` presence) and
inject it through `ApiServerOptions` beside the existing
`uiDistDir`. The static branch treats the source uniformly:

1. if an explicit/on-disk dist is configured → existing
   `serveUiFile` filesystem path, unchanged;
2. else if an embedded source is injected and carries
   `index.html` → serve from the embedded set, reusing the same
   admission block (`api.ts:1283-1311`) with a `serveUiAsset`
   sibling that mirrors `serveUiFile`'s resolution, content-type,
   CSP and cache rules against the in-memory set;
3. else → the existing fall-through 404 envelope.

The `node:sea` calls live in exactly one adapter (in `api/` or at
the `cli/serve.ts` seam that builds the source), guarded by
`isSea()` before any `getAssetKeys()` call, so source-mode Node 24
runs never touch the throwing API. `serve.ts`'s startup selection
gains one branch — packaged-with-assets — after the existing
`uiDistDir: null / explicit / default-dist` resolution, preserving
its precedence: explicit option > on-disk default dist >
embedded (source mode never reaches the embedded branch because
`isSea()` is false there). This mirrors the injectable-override
pattern already used for `isSea` in `execution/index.ts`, so tests
inject a fake source and never need a SEA.

*Alternative considered — reuse `uiDistDir` by pointing it at the
SEA VFS mount or extracting to disk:* rejected (see D4).
*Alternative — a second `uiEmbeddedAssets` boolean flag plus
`node:sea` imports inside `api.ts`:* rejected; it would put
Node-26-SEA-only calls in the module that must run install-free on
Node 24 and break the port rule (ADR-029). The port keeps
`api.ts` free of `node:sea`.

### D3: Per-request `getAsset`, no eager load, no caching layer

Serve each request with a fresh `getAsset(key)` copy (the Node API
returns a copy; `getRawAsset` returns the live buffer and the docs
warn against writing to it — not used). The SPA shell and hashed
assets are request-light (browser-cacheable by the existing
`immutable` rule), so per-request reads cost nothing measurable
and avoid holding a second copy of every asset in controller
memory. Presence is checked per key (`keys` set captured once at
source construction from `getAssetKeys()`, plus `has`); a key
absent from the set is the 404 envelope — `getAsset`'s throw is
never used for control flow on the hot path.

### D4: Rejected — `useVfs` virtual filesystem

Node 26.9+ can mount the `assets` (or a `vfsArchive` ZIP) as a
read-only VFS and let `node:fs`/ESM `import.meta` resolve against
it. Rejected for this change: it is stability 1.0 ("early
development"), it relocates the main script itself into the VFS
root (changing `import.meta.url` semantics the whole CLI resolves
paths from — `serve.ts:4443` and others), it forbids snapshot/code
cache combinations, and the plain `assets` + `getAsset` path is
stability 1.1 and sufficient for a read-only byte source. If VFS
matures, it is a later, separately specced migration.

### D5: Rejected — extract embedded assets to a temporary dist at startup

Copying `getAsset` bytes into a temp directory so the existing
`serveUiFile` path runs unchanged was considered and rejected: it
adds filesystem writes, cleanup/lifecycle questions, a writable
location requirement (read-only installs), and a second source of
truth for "which build is this", for zero behavioural benefit over
serving the bytes directly (D2/D3). The existing branch's rules
are small and already unit-tested; mirroring them against the
in-memory set keeps one behaviour contract.

### D6: The SEA build produces the web assets itself (transparent build-time step)

`buildSea()` gains a step 0: run the same Vite web build the repo
already uses (`npm run web:build` equivalent —
`packages/web` `vite build`, via the already-installed Vite
binary, argument-array spawn as everywhere in this script).
Transparent means: no new flag, no manual prerequisite — a fresh
`npm run sea` after `npm ci` works, and a missing web build
disables nothing silently: the step either produces
`packages/web/dist/index.html` (then every file under it is
embedded per D1) or the SEA build fails non-zero *before* writing
any artefact, naming the failure (the web-build exit output) —
never a partial binary, never an asset-less binary by accident
(the asset-less honest-404 behaviour in the specs exists only for
deliberately unembedded builds/tests, e.g. a fake source).

Reusing the normal web build (rather than a bespoke SEA-only Vite
config) guarantees "embedded assets are the approved web build
output" (repository-build scenario): the same `vite.config.ts`
strict-CSP build (`assetsInlineLimit: 0`, hashed `assets/`,
`base: '/'`) whose `dist/.vite/bundled-packages.json` the licence
gate already reads — so the release gate's bundled-packages rule
is unaffected (same input build, now also embedded). The
`dist/.vite/` manifest file itself is build metadata, not a
servable asset: it is excluded from the `assets` map (the walk
skips dot-directories under the dist root), keeping the embedded
set exactly the browser-servable files.

The SEA bundle build order becomes: web build → CLI Vite bundle →
sea-config (now with `assets`) → blob → `--build-sea` inject →
checksums. Requesting no web assets is not a supported knob;
removing the step is a spec change, not a flag.

### D7: CI and smoke assert the embedded leg as required

`scripts/sea-smoke.mjs` drops its 404-tolerant branch: after the
existing bootstrap leg, `GET /` with the session cookie MUST
return 200 with `<title>DevWeft</title>`, and one referenced hashed
asset MUST return 200 — the harness already proves the binary
starts from a disposable home with nothing beside it, which is
exactly the "binary alone" condition. The CI `sea` job needs no
new steps (it already runs this harness); `scripts/sea.test.ts`'s
end-to-end leg gains the assertion that the built sea-config
carried an `assets` entry for `index.html` (pure-function tests
for the walk/key mapping and `buildSeaConfig` shape run
install-free, like the existing eight).

## Risks / Trade-offs

- [`getAssetKeys` throws outside a SEA] → Mitigation: D2 guards
  construction with `isSea()`; source-mode unit tests inject a
  fake source and never call the real adapter (probed:
  Node v26.15.0 `getAssetKeys()` outside SEA throws
  `ERR_NOT_IN_SINGLE_EXECUTABLE_APPLICATION`, `isSea()` false).
- [SEA blob grows by the web bundle size] → Mitigation: accepted
  and intended (ADR-019); the artefact is ~154 MB of Node runtime —
  the SPA is a few hundred KB of JS/CSS. No compression knob is
  added (`vfsArchive` rejected in D4).
- [A stale on-disk `packages/web/dist` gets embedded instead of a
  fresh build] → Mitigation: D6 always rebuilds via the web build
  step before embedding; leftover dist from an older source state
  is overwritten by Vite's `emptyOutDir` default.
- [Key/path mismatch between the walk and request resolution
  (Windows separators, leading slash, `..`)] → Mitigation: keys
  are dist-relative POSIX paths built with explicit `/` joins;
  request resolution reuses the existing segment sanitiser
  (`resolveUiPath` rules: decode, reject `\`/`\0`/`..`/leading
  escapes) against the key set, never the filesystem; unit tests
  cover traversal against the embedded fake.
- [`index.html` served from memory loses `HEAD`/range semantics]
  → Mitigation: `serveUiFile` today sets `content-length` and ends
  body-less on HEAD; the embedded sibling replicates exactly that
  (no range support exists today).
- [Node changes `node:sea` in a future LTS] → Mitigation: the
  adapter is one small module behind the port (D2); the smoke
  leg (D7) fails loudly if assets stop arriving.

## Migration Plan

No data or API migration. Source-mode behaviour is unchanged;
packaged `GET /` moves from envelope to SPA. Rollback (if ever
needed) is: stop embedding (revert D6 step + D1 map) and restore
the smoke's tolerant branch — the runtime port then simply
receives no embedded source and answers the honest 404, which the
specs keep as the absence behaviour. Docs:
`docs/operations/SEA-PACKAGING.md` gains the embed step and drops
no existing claim (its "browser checks unsupported" sentence is
untouched; asset embedding was never documented as absent there,
but the new step is recorded so the build remains reproducible
from the doc).

## Platform notes (ADR-023)

- Linux x64/arm64, Windows x64, macOS arm64: `node:sea` `assets`
  and `getAsset` are platform-identical; keys are POSIX-relative
  strings, so no `sep` handling exists in the embedded path at
  all. CI proves Linux now; the same build runs unchanged on the
  other SEA platforms.
- macOS x64 / Alpine / s390x: SEA unsupported → npm package path,
  on-disk dist serving — unaffected.

## Open Questions

None blocking. GitHub issue number to be confirmed/created at
apply time (recorded in proposal traceability).
