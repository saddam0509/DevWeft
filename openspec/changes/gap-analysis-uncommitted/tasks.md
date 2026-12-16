# Tasks: gap-analysis-uncommitted

Test-first where a test gap exists. No commit; worker leaves tree for architect REVIEW.

## 1. Bootstrap TTL (one worker)

- [ ] 1.1 `packages/devweft/src/api/api.ts`: add `BOOTSTRAP_TTL_MS = 60 * 60_000`; add `bootstrapCreatedAt: number | null` to `ApiInternals`; initialise `null` in `createApiServer`; set `now()` in `mintBootstrapToken`; staleness check `now() - created > BOOTSTRAP_TTL_MS` serves the expiry page in the bootstrap route.
- [ ] 1.2 Targeted test (optional): `api/bootstrap-ttl.test.ts` asserting a token older than `BOOTSTRAP_TTL_MS` serves the expiry page.

## 2. Opencode testedRange (one worker)

- [ ] 2.1 `packages/devweft/src/execution/index.ts`: change `testedRange` to `'>=2.4.0 <2.6.0'`.

## 3. Motion-gate overlay fix (one worker)

- [ ] 3.1 `packages/website/src/styles.css`: append `opacity: 1 !important; transform: none !important;` to `[data-motion-gate="paused"] *` and `[data-motion-gate="reduced"] *` rules.

## 4. Verify (architect)

- [ ] 4.1 `npm run check` clean; typecheck clean; `openspec validate gap-analysis-uncommitted --strict` valid; lint clean in changed files.
- [ ] 4.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect).
