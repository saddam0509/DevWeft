# Tasks

## 1. Hosted CTA hrefs

- [x] 1.1 In `packages/website/src/App.tsx`, change the primary CTA href to `https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md` and the secondary CTA href to `https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md`; remove both `../../` relative hrefs. No copy, layout, Vite config, or asset changes. Verify: source grep shows exactly the two absolute blob URLs and no `../../README` / `../../docs` strings.
- [x] 1.2 Confirm both target paths exist on the integrated ref before relying on them: `git ls-tree -r --name-only origin/docs/foundation -- README.md docs/operations/FIRST-10-MINUTES.md` lists both (read-only; no account/GitHub setting changes). Verify: both paths printed; record output in the worker report. (Already confirmed at proposal time on `57f1886`; re-confirm at apply.)

## 2. Landing contract tests

- [x] 2.1 Update the CTA test in `packages/website/test/landing.test.ts` (existing "primary CTA targets in-repo documentation" case and adjacent assertions): assert both CTA hrefs equal the absolute `https://github.com/saddam0509/DevWeft/blob/docs/foundation/...` URLs, assert neither is `../../`-relative or same-origin, and assert no non-`github.com` host. Keep the existing no-telemetry / no-external-script assertions intact and offline/deterministic (no live network fetch). Verify: `npm run website:test` passes; deliberately reverting one href to `../../README.md` makes the test fail (record the negative check).

## 3. Targeted production navigation verification

- [x] 3.1 Run `npm run website:build`, then serve `packages/website/dist/` alone on an ephemeral loopback port (no repository checkout files served). In the already-installed browser, load the page and confirm: both rendered CTA hrefs are the absolute GitHub blob URLs; following/resolving each does not produce a same-origin 404 (e.g. `/README.md`, `/docs/operations/FIRST-10-MINUTES.md`) and does not depend on local Markdown or asset paths; page itself loads with no console errors and same-origin assets 200. Verify: save redacted screenshot + request log under scratch (e.g. `/tmp/opencode/...`), quote exact hrefs/statuses in the report; stop the loopback server afterwards.
- [x] 3.2 Re-run the full local gates: `npm run website:test` and `npm run website:build` exit 0; built `dist/index.html`/bundle contains the two absolute CTA URLs and no telemetry/external-script strings; confirm `git status` shows only `App.tsx` + `landing.test.ts` modified (no Vite config, docs duplication, or shared-file edits). Verify: outputs quoted in the worker report.

## 4. Validation and handover

- [x] 4.1 Run `openspec validate m13-website-hosted-links --strict` (pinned CLI per CI, `@fission-ai/openspec@1.16.1`). Verify: exit 0, no errors.
- [x] 4.2 Architect (not the worker): after review, archive the change so the living `website` spec CTA scenario is updated, then run `openspec validate --all --strict`; update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` and the ROADMAP website row evidence. Verify: `--all --strict` clean; living spec shows absolute-blob CTA scenarios.

## Workflow follow-up

- Architect: approve proposal → create/link GitHub issue if needed (#106/#107 traceability) → IMPL/REVIEW tasks → worker worktree from `docs/foundation` (`task/<id>-website-hosted-links`) → review (rerun gates + dist-only navigation evidence) → archive/sync specs → commit/push checkpoint (never force). Publication and any Pages `base`/domain decision remain owner-only.
