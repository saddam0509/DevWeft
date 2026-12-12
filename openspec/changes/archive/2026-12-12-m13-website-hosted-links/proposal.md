# Proposal

## Why

The M13 landing page's two CTAs use repo-relative hrefs (`../../README.md`, `../../docs/operations/FIRST-10-MINUTES.md` in `packages/website/src/App.tsx`). Those resolve when viewing the repo, but the production `dist/` is a standalone static site: local browser verification of the dist-only build at baseline `57f1886` (task `02c2681d`, evidence `/tmp/opencode/website-smoke-57f1886/REPORT.md` + `results.json`) followed the primary CTA to `http://127.0.0.1:18765/README.md` → **404**, and the secondary guide link 404s the same way. A visitor on the hosted site would hit a dead "Get started" link — the exact failure ROADMAP release acceptance (tested production website, accurate in-repo CTA guidance) is meant to catch.

## What Changes

- Point both landing CTAs at absolute HTTPS GitHub blob URLs for the public repository, pinned to the existing integrated `docs/foundation` ref (where both documents exist; the default branch `main` lacks `docs/operations/FIRST-10-MINUTES.md`):
  - Get started → `https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md`
  - First 10 minutes → `https://github.com/saddam0509/DevWeft/blob/docs/foundation/docs/operations/FIRST-10-MINUTES.md`
- Update the living `website` spec requirement "Landing claims stay accurate and scoped" so the CTA scenario requires hosted-resolvable in-repository documentation (absolute public-repo blob path) instead of a merely relative/documented path.
- Update `packages/website/test/landing.test.ts` CTA assertions: hrefs must be absolute `https://github.com/.../blob/docs/foundation/...` URLs for the two docs, no relative `../../` hrefs, no paid-upsell/non-repo destination.
- Add targeted production navigation verification to the apply tasks: build the site, serve `dist/` alone on loopback, and confirm both CTAs resolve to the public repo docs without relying on local Markdown files or asset paths.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `website`: CTA hrefs become absolute public-repo GitHub blob URLs on the integrated `docs/foundation` ref so they resolve from the standalone hosted `dist/`; repo-relative hrefs are no longer acceptable for the landing CTAs.

## Impact

- `packages/website/src/App.tsx` (two CTA hrefs only; no layout/copy change)
- `packages/website/test/landing.test.ts` (CTA assertions)
- Living `openspec/specs/website/spec.md` after archive (CTA scenario wording)
- No change to `packages/website/vite.config.ts` (`base: '/'` untouched), `index.html` metadata, brand assets, CI, or SEA packaging.

## Out of scope

- Any Vite `base` change, GitHub Pages project-prefix rebuild, or custom-domain/root-host publication setup (owner-operated per DEPLOY.md; documented separately).
- External publication of the site, DNS, GitHub settings/account changes, or CI publish/deploy jobs.
- Copying/duplicating repository Markdown (`README.md`, guides) into `packages/website/dist/` or `public/`.
- Analytics, telemetry, or third-party scripts/trackers (ADR-035 stays intact); absolute `og:url`/`og:image`/canonical work stays owner-at-publish (prior change `m13-website-ci-og-metadata`).
- New npm dependencies, React/Vite pin changes, or SEA embedding changes.

## Owner approval required

None for this slice. No new dependency, spend, install, ADR change, or GitHub/ownership setting. The target ref (`docs/foundation`) and public repo already exist and are integrated; publication of the site itself remains owner-only per ADR-028/DEPLOY.md. Documentation-drift risk (ref rename) is handled as a documented risk in design.md, not a new owner setting.

## Traceability

- PRD: DW-001 (public presence / accurate product claims), DW-003 (accessible, accurate landing), DW-024 (free-hosted marketing site, no telemetry)
- ADRs: ADR-019 (React/Vite marketing package), ADR-028 (release/branch policy; `docs/foundation` integration ref, owner-gated publication), ADR-029 (two-package workspace; website excluded from SEA), ADR-035 (no telemetry on marketing site)
- GitHub issue: #106 (M13 website), #107 (website CI + OG metadata) — this change is the hosted-links follow-up to the preview-verification 404 evidence; create/link a follow-up issue on approve if the architect requires one distinct from #106/#107
- EXECUTION.md scenarios: none directly; supports ADR-028 release gates for a tested production website build and ROADMAP "Website and brand" completion-matrix acceptance (owner publication + installed visual checks remain)
- Prior evidence: task `02c2681d` browser smoke at `57f1886` (`/tmp/opencode/website-smoke-57f1886/REPORT.md`, `results.json` — `ctaCheck.ctaStatus: 404`)
- Archive predecessors: `2026-12-12-m13-website-brand`, `2026-12-12-m13-website-ci-og-metadata`
