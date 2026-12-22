# SEA packaging

How the `devweft` single executable is built (M6-06; [ADR-016](../decisions/ADR-016-CORE-LANGUAGE-RUNTIME.md)
as amended by [ADR-020](../decisions/ADR-020-TUI-AND-CLI.md); platform support
per [ADR-023](../decisions/ADR-023-OS-SUPPORT-MATRIX.md)).

## What you get

`npm run sea` builds one unsigned binary — `dist/devweft` (or
`dist/devweft.exe` on Windows) — with the Node 26 runtime, the whole
`devweft` CLI and the built web UI assets embedded in it, plus
`dist/SHA256SUMS` holding its SHA-256 checksum
in the release-gate format ([ADR-028](../decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md)).
The build also stamps the current git commit into `dist/devweft.commit.json`,
embedded as a SEA asset; `version` prints `devweft 0.1.0 (<commit>)` when
stamped, and `--json` includes the `commit` field (A01).
Packaged `GET /` serves the web UI from the binary alone — no
`packages/web/dist` beside the executable is required or consulted
(sea-embed-web-ui-assets; [ADR-019](../decisions/ADR-019-WEB-UI-FRAMEWORK.md),
[ADR-020](../decisions/ADR-020-TUI-AND-CLI.md)).
Nothing is uploaded, tagged or published by the build; the artefact stays in
your worktree until a release step deliberately ships it. Packaged `serve`
starts with browser checks unsupported (honest install offer naming the
supported source/npm mode) because the single executable externalises the
optional Playwright package — browser checks need the npm package until a
packaged browser path is separately approved.

The binary is about 154 MB on Linux (almost all of it the Node runtime).
At build time the current git commit is stamped into `devweft.commit.json`
and embedded alongside the bundle; `devweft version` then prints
`devweft 0.1.0 (<commit>)` (A01).
Copy it anywhere and run it — it needs no `node_modules` and no separate
Node install:

```sh
./dist/devweft version
./dist/devweft doctor --json
```

## Build steps

`scripts/sea.ts` is deterministic and uses only already-approved tools:

0. **Web build.** The web UI is built with the existing approved build
   (`npm run web:build`, a Vite production build in `packages/web`). This
   step is part of `npm run sea` itself: if the web build cannot run, the
   SEA build fails non-zero before writing any artefact. Every built file
   (the index page plus its hashed assets; build metadata under
   dot-directories such as `dist/.vite/` is excluded) is then embedded
   into the single executable via the sea-config `assets` dictionary, so
   the packaged controller serves the SPA from the binary alone.
1. **Bundle.** The CLI entry (`packages/devweft/src/main.ts`) is bundled to
   one self-contained ES module (`dist/devweft.mjs`) with the approved Vite
   (SSR/node target, dependencies inlined, production mode). An ES module
   entry is required by ADR-020: Ink 8 uses top-level `await`, so no
   CommonJS bundle exists, and Node 24 SEA accepts only a CommonJS main.
   The optional Playwright adapter is externalized — it loads dynamically
   and ships its own browser binaries, so it can never live inside the
   executable; without it installed the adapter reports that honestly, as
   it does under npm.
2. **Blob.** `node --experimental-sea-config dist/sea-config.json` generates
   the SEA preparation blob (`"mainFormat": "module"`), carrying the
   embedded web `assets` alongside the main module.
3. **Inject.** `node --build-sea dist/sea-config.json` — the Node 26
   built-in flag — injects the blob into a copy of the Node binary. No
   `postject` is used: it is not an approved dependency in this repository,
   and the built-in flag performs the injection itself.
4. **Checksums.** `dist/SHA256SUMS` is written beside the binary.

Build and target Node binaries must match (Node SEA requirement), so the
building `node` must be Node 26 LTS. Node 24 remains the minimum for the
npm package; the script defaults to the running `node` and accepts
`--node <binary>` to point at a Node 26 install:

```sh
npm ci            # once, for Vite and the CLI dependencies
npm run sea       # with Node 26 on PATH (or: node scripts/sea.ts --node /path/to/node26)
```

## Platforms and the npm fallback

| Platform | SEA | Path |
| --- | --- | --- |
| Linux x64/arm64 (glibc) | Yes | `npm run sea` |
| Windows x64 | Yes | `npm run sea` (`devweft.exe`) |
| macOS arm64 | Yes | `npm run sea` |
| macOS x64 | **No** (Node SEA does not support it, ADR-016) | npm package only |
| Alpine / s390x and others | No (ADR-023) | npm package |

The npm workspace package (`packages/devweft`) is intended as the
first-class fallback for platforms without SEA (including macOS x64): it
runs the same `devweft` command on any Node 24+ system. Today the package
is marked `private: true` in `packages/devweft/package.json` and no npm
publish job exists, so **no npm package is published yet**; the only built
release artefacts are the unsigned SEA binary and an npm-pack tarball
(`.tgz`) from `node scripts/release.ts build <out>` (also built by the
`Release` workflow on `v*` tags). Publishing to npm needs an owner decision
and a registry token; until then install from source on Node 24+ or use
the SEA binary. On an unsupported platform `npm run sea` refuses without
writing a partial artefact. CI builds and smoke-tests the SEA on
ubuntu-latest only; Windows/macOS SEA builds remain the documented ADR-023
path and are CI-gated later by owner decision.

## Unsigned builds

SEA artefacts built here are **unsigned**. Code signing is owner-held
(OA-9); no signing, notarization or npm upload step exists in this
repository. The tag-driven `Release` workflow
(`.github/workflows/release.yml`) builds the SEA binary and the release
artefacts, writes one sorted `SHA256SUMS` covering every file and attaches
them to a GitHub Release. Verify a downloaded binary against its
`SHA256SUMS` entry (`sha256sum -c SHA256SUMS`). Owner acceptance
(OA-11/OA-15/OA-17) still gates the first tag.
