# Tasks

## 1. Tests first

- [x] 1.1 `scripts/sea.test.ts`: notices asset key present; missing notices file refuses build with no artefact.
- [x] 1.2 `packages/devweft/src/cli/about.test.ts` + API licences route test: embedded provider returns entries; absent-data message no longer says "write handler not wired".

## 2. Implementation

- [x] 2.1 `scripts/sea.ts`: embed `THIRD-PARTY-NOTICES.md` in sea-config assets; refuse build when missing.
- [x] 2.2 Notices provider (SEA asset via `node:sea` guarded read, else filesystem) consumed by `runAbout` and the serve licences seam; parser unchanged.
- [x] 2.3 API licences missing-data envelope wording fix in `packages/devweft/src/api/api.ts`.

## 3. Verification

- [x] 3.1 Targeted tests (`sea.test.ts`, `about.test.ts`, API web-ui test); `npm run lint`; `npm run typecheck`.
- [x] 3.2 Rebuild SEA with Node 26; `<bin> about --licences` from a bare directory exits 0; live UI About lists entries (replay pass 1).
- [x] 3.3 `openspec validate app-e2e-sea-licences-notices-embed --strict` clean.
- [x] 3.4 Lead-architect review before archive; worker does not commit.
