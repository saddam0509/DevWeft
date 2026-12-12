# Tasks

## 1. Package scaffold

- [ ] 1.1 Create private `packages/website` with `package.json` (Apache-2.0, private, engines node>=24), Vite + React 19 pins matching `@devweft/web` exactly, `tsconfig`, and `vite.config` outputting to `dist/`. Prove: `npm install` at root succeeds; workspace lists `@devweft/website` (or chosen name).
- [ ] 1.2 Add root scripts `website:build` and `website:test` in root `package.json`. Prove: `npm run website:build` and `npm run website:test` resolve.

## 2. Brand assets and landing

- [ ] 2.1 Add original SVG brand assets (wordmark and/or mark for "DevWeft") under the package public/assets path; no external logo URLs. Prove: files exist and are referenced by the landing page.
- [ ] 2.2 Implement the landing page (brand-first hero, one headline, one supporting sentence from VISION, one CTA to in-repo docs, one dominant visual). Include one `main` landmark, document title containing "DevWeft", and accessible brand naming. Prove: focused tests on built or source DOM contract (title, main, brand text, CTA href, no analytics script tags).
- [ ] 2.3 CSS variables / expressive fonts without purple-on-white, cream+terracotta, or glow/pill AI defaults. Prove: visual tokens live in package CSS; no Inter/Roboto/Arial-only stack as the sole display font.

## 3. SEA fence, ADR, docs

- [ ] 3.1 Confirm SEA/release asset selection stays `packages/web` only; add a brief comment or assertion so `packages/website/dist` is never selected. Prove: targeted test or script check naming the marketing path as excluded.
- [ ] 3.2 Amend `docs/decisions/ADR-029-SOURCE-LAYOUT.md` for optional private `packages/website` (not SEA-embedded). Prove: amendment paragraph present.
- [ ] 3.3 Add free-host instructions (GitHub Pages and/or Cloudflare Pages) stating owner-operated publication, build artifact path, and no telemetry. Prove: doc path linked from package README or root README section.

## 4. Validate

- [ ] 4.1 `npm run website:build` and `npm run website:test` pass; `openspec validate m13-website-brand --strict` passes.
- [ ] 4.2 Leave PROJECT-STATUS.md / SESSION-HANDOVER.md updates to the architect after review (do not edit those files in the worker).
