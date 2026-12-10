# Tasks: M6-06 SEA single-executable packaging

## 1. Specification

- [x] Add the ADDED `repository-build` requirement "A single executable is built where Node supports it, with the npm package as fallback" with build, CI-smoke and unsupported-platform scenarios in `openspec/changes/m6-06-sea-packaging/specs/repository-build/spec.md`; verified by `openspec validate m6-06-sea-packaging --strict`

## 2. Build script + tests (tests first)

- [x] Add `scripts/sea.ts`: Vite-bundle the CLI entry to one ES module, generate the blob with `node --experimental-sea-config`, inject with the Node 26 built-in `node --build-sea` (no `postject` — not an approved dependency), write `SHA256SUMS`; verified by `scripts/sea.test.ts` (pure decisions install-free; end-to-end build + `version`/`doctor --json` smoke runs only when Vite and Node 26 are present, else skips with a reason)
- [x] Add `npm run sea` to `package.json` (script only); verified by the `npm run sea` wiring test in `scripts/sea.test.ts`

## 3. CI job

- [x] Add the `sea` job to `.github/workflows/ci.yml`: Node 26, `npm ci`, `npm run sea`, `<binary> --version`, `<binary> doctor --json`, no upload step; verified by the CI-wiring test in `scripts/sea.test.ts`

## 4. Operations doc

- [x] Write `docs/operations/SEA-PACKAGING.md` (build, platforms, npm fallback, unsigned status, checksums); verified by its presence and links to ADR-016/ADR-020

## 5. Validation

- [x] Local SEA build on Linux with Node v26.15.0 recorded in `design.md` (commands and outputs, checksum verified, smoke commands exit 0 from an empty directory)
- [x] `openspec validate m6-06-sea-packaging --strict` passes
- [x] `npm run check` passes (also with `CI=true`); `npx tsc --noEmit -p .` 0 errors
- [ ] Lead architect reviews, archives and updates status
