## 1. Remove dead placeholder surface

- [x] 1.1 Delete `SECTION_FIXTURES` / `sectionFixture` from `packages/web/src/fixtures.ts` (or delete the module if unused); remove `PlaceholderView` and the `!isLiveSection` branch from `packages/web/src/main.tsx`; drop unused `.coming-next` CSS if nothing else references it; verify TypeScript/build still pass
- [x] 1.2 Update palette tip / shell file comments that claim coming-next placeholders; verify no user-visible "Coming next in wave 9" string remains under `packages/web`

## 2. Tests and validation

- [x] 2.1 Add/adjust web tests: every `SectionId` is in `LIVE_SECTION_IDS`; navigating each live section never renders coming-next copy; settings/providers/roles/recipes/vault still mount their live containers (smoke)
- [x] 2.2 Run `openspec validate m12-retire-coming-next-fixtures --strict` and `npm run web:test`; record pass counts in the finish report

## Workflow follow-up

- Architect archives after review, merges to `docs/foundation`, updates PROJECT-STATUS.md / SESSION-HANDOVER.md, finishes REVIEW, closes the GitHub issue if filed.
