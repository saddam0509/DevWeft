# Proposal: M6-06 SEA single-executable packaging

## Why

ADR-016 distributes DevWeft as a Node SEA single executable where supported,
with the npm package as fallback (and the only path for macOS x64); ADR-020
amends this so the SEA embeds Node 26 LTS, built with `node --build-sea` and
an ES module entry, because Node 24 SEA accepts only a CommonJS main script
and Ink 8 needs top-level `await`. Nothing in the repository builds that
executable yet: there is no build script, no `npm run sea`, and no CI job
proves the SEA runs. This change adds the deterministic build, proves it with
`--version` / `doctor --json` smoke tests locally and in CI on ubuntu-latest,
and keeps the npm path first-class.

## What Changes

- New `scripts/sea.ts`: a deterministic SEA build. It bundles the `devweft`
  CLI entry (`packages/devweft/src/main.ts`) to one self-contained ES module
  with the already-approved Vite (Playwright stays external — it is an
  optional dependency loaded dynamically), generates the SEA blob with
  `node --experimental-sea-config` on the running Node, injects it with the
  Node 26 built-in `node --build-sea` flag, and writes SHA-256 checksums
  beside the artefact. Unsigned builds only; nothing is uploaded.
- `postject` is **not** used: it is not an approved dependency anywhere in
  this repository, and the task forbids adding one without owner approval.
  Node 26's `--build-sea` performs the injection itself (verified locally).
- New `npm run sea` script (package.json script only).
- New CI job `sea` on ubuntu-latest: installs dependencies, builds the SEA
  with Node 26, and runs `<binary> --version` and
  `<binary> doctor --json` as a smoke test. It uploads nothing.
- New `docs/operations/SEA-PACKAGING.md` documenting the build, the npm
  fallback, platform support and the unsigned status.
- ADDED requirement in the `repository-build` capability: a single executable
  is built where Node supports it, with the npm package as fallback.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `repository-build`: gains the requirement "A single executable is built
  where Node supports it, with the npm package as fallback" (ADDED; the
  existing requirements are unchanged).

## Impact

- Affected code: new `scripts/sea.ts` + `scripts/sea.test.ts`,
  `package.json` (script only), `.github/workflows/ci.yml` (new `sea` job
  only), `docs/operations/SEA-PACKAGING.md` (new), this change. No new
  dependency; Vite and `@vitejs/plugin-react` are already approved
  devDependencies of `@devweft/web` (ADR-019, ADR-028).
- Out of scope: code signing (owner-held, OA-9); uploading or publishing any
  artefact; embedding web UI assets in the SEA; Windows and macOS SEA builds
  in CI (documented, gated later); any change to the npm package path.
- Owner approval required: **none** — no new dependency, ADR change, spend,
  install beyond the existing lockfile, or GitHub setting. ADR-016/ADR-020
  pre-approve this distribution shape.

## Traceability

- PRD: DW-022 (repository build and gates).
- ADRs: ADR-016 (SEA where supported, npm fallback, macOS x64 npm-only),
  ADR-020 (Node 26 `--build-sea`, ES module entry, Ink top-level `await`),
  ADR-023 (platform support matrix), ADR-028 (release gates).
- GitHub issue: #68.
- EXECUTION.md scenarios: none (no EXECUTION.md in this repository checkout;
  scenario coverage is the living `repository-build` spec, asserted by tests
  here).
