# Design: embed notices in SEA

## Context

- CLI: `packages/devweft/src/cli/about.ts` — `defaultNoticesDir()` is two levels above `src/cli/` via `import.meta.url`; `noticesPathFor` falls back to repo root. In the SEA bundle `import.meta.url` resolves inside the binary's virtual FS, so neither path exists → exit 1.
- Serve seam: `packages/devweft/src/cli/serve.ts` licences seam does the same filesystem lookup; `null` → API 501 with message "write handler not wired" (`packages/devweft/src/api/api.ts` `errorMessageFor` + licences route).
- Build: `scripts/sea.ts` `collectWebDistAssets` walks `packages/web/dist` into sea-config `assets`; serve already reads embedded UI via `createSeaUiAssetSource` (`packages/devweft/src/api`). The notices file at repo root is the pack-time source (npm package copies it into `packages/devweft/`).

## Approach

1. `scripts/sea.ts`: add the notices file (repo-root `THIRD-PARTY-NOTICES.md`, resolved relative to the build root) to the sea-config `assets` map under key `THIRD-PARTY-NOTICES.md`. Build refuses (no partial artefact) when it is missing, mirroring the web-assets refusal. Keep keys sorted/deterministic; update `scripts/sea.test.ts`.
2. Runtime: introduce a tiny notices-text provider seam mirroring the UI asset source: in SEA, read asset `THIRD-PARTY-NOTICES.md` via `node:sea` `getAsset` (guarded try/catch like the UI source); else filesystem via existing `noticesPathFor`. Both `runAbout` and the serve licences seam consume it; parser (`parseNoticesEntries`) unchanged.
3. Message honesty: the licences route's missing-data case gets its own envelope message (e.g. "licence entries unavailable") instead of reusing `not-implemented`'s "write handler not wired". Decide exact code in implementation; keep status 501 only for genuinely absent seam/file in non-SEA builds.

## Alternatives rejected

- Embedding notices text into the JS bundle at build time (string constant): works, but duplicates the SEA asset mechanism and risks stale copies; asset route reuses proven plumbing.
- Copying the file beside the binary at install: violates the single-executable/no-sibling-files requirement already proven for the UI.

## Tests

- `scripts/sea.test.ts`: asset map includes notices key; missing notices refuses build.
- `packages/devweft/src/cli/about.test.ts`: embedded-text path returns entries (inject fake provider).
- API/serve test: licences route 200 with entries from seam; missing-file message wording.
- Manual: rebuild SEA (`npm run sea`, Node 26), run `<bin> about --licences` from `/tmp`, open About in live UI (replay `playwright-pass1.mjs`).

## Platforms

SEA platforms only (Linux/Windows/macOS-arm64, ADR-023); npm/source behaviour unchanged. No ADR conflict; extends ADR-020 embedding precedent from `sea-embed-web-ui-assets`.
