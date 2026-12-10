# Tasks: M6-03 third-party transparency completion

- [x] Extract SBOM rendering to `scripts/sbom.ts` (+ `scripts/sbom.test.ts`), re-exported from `scripts/release.ts`; `release.test.ts` stays green
- [x] Licence allowlist gate in `scripts/release.ts` (`checkLicences`): allowed / disallowed / undetectable, named in `release.test.ts`
- [x] Owner exceptions: `docs/licensing/EXCEPTIONS.json` (empty) + `docs/licensing/README.md`; exact package+version+licence match, malformed file fails closed; tests in `release.test.ts`
- [x] NOTICE carrying: `noticeFile` read in `collectFromLockfile` (injected reader), `parseNotices` round-trips NOTICE sections, stale NOTICE fails `checkRelease`; tests in `release.test.ts`
- [x] Optional-install terms module `packages/devweft/src/transparency/` (`index.ts`, `transparency.ts`, `transparency.test.ts`): `termsOffer`, `recordAcceptance` (store event, admitted principal, injectable clock), `hasAcceptance`, `decline`; Lightpanda external-binary-only test
- [x] `devweft about --licences` NOTICE-aware test in `packages/devweft/src/cli/about.test.ts`
- [x] Regenerate `THIRD-PARTY-NOTICES.md` from the current tree (no bundled components today)
- [x] `npm run check` green and `openspec validate m6-03-transparency --strict` green
- [ ] Lead architect reviews, archives and updates status
