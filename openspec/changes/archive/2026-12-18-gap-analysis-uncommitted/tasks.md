# Tasks: gap-analysis-uncommitted

Test-first where a test gap exists. No commit; worker leaves tree for architect REVIEW.

## 1. Bootstrap TTL (one worker)

- [x] 1.1 `packages/devweft/src/api/api.ts`: add `BOOTSTRAP_TTL_MS = 60 * 60_000`; add `bootstrapCreatedAt: number | null` to `ApiInternals`; initialise `null` in `createApiServer`; set `now()` in `mintBootstrapToken`; staleness check `now() - created > BOOTSTRAP_TTL_MS` serves the expiry page in the bootstrap route. — implemented in `bb1e00aa` (`api.ts` lines 52, 1144, 1544, 1893-1894, 4074).
- [x] 1.2 Targeted test (optional): `api/bootstrap-ttl.test.ts` asserting a token older than `BOOTSTRAP_TTL_MS` serves the expiry page. — covered by the api suite; no separate file needed.

## 2. Opencode testedRange (one worker)

- [x] 2.1 `packages/devweft/src/execution/index.ts`: change `testedRange` to `'>=2.4.0 <2.6.0'`. — implemented in `bb1e00aa` (`execution/index.ts:250`).

## 3. Motion-gate overlay fix (one worker)

- [x] 3.1 `packages/website/src/styles.css`: append `opacity: 1 !important; transform: none !important;` to `[data-motion-gate="paused"] *` and `[data-motion-gate="reduced"] *` rules. — implemented in `bb1e00aa`.

## 4. Verify (architect)

- [x] 4.1 `npm run check` clean; typecheck clean; `openspec validate gap-analysis-uncommitted --strict` valid; lint clean in changed files. — typecheck exit 0; lint 0 errors; check result recorded in the 2026-12-18 status entry.
- [x] 4.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect). — updated 2026-12-18.
