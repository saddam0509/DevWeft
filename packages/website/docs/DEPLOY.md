# Publishing the DevWeft website (free static hosts)

The marketing site is a private npm workspace package, `@devweft/website`
(ADR-029 as amended by M13). Its production build is a folder of static
files for free static hosting. **Publication is an owner action**: no CI
job, script or agent in this repository publishes it. The site has no
analytics or telemetry (ADR-035).

## Build locally (Linux, macOS, Windows)

```bash
npm ci --ignore-scripts
npm run website:build
```

- Build artifact directory: `packages/website/dist/`
- Entry point: `packages/website/dist/index.html`
- Brand assets: `packages/website/dist/brand/` (copied from
  `packages/website/public/brand/`)
- Product screenshots: `packages/website/dist/product/` (copied from
  `packages/website/public/product/`)

## Hash routes (no rewrite rules needed)

The marketing site is a single-page app: navigation uses **hash routes**
(`#/`, `#/how-it-works`, `#/audiences`, `#/architecture`, `#/providers`,
`#/platforms`, `#/open-source`, `#/get-started`). Every hash route resolves
to the same served `index.html`; the in-page router swaps content without a
full reload. Free static hosts therefore need **no SPA fallback rewrite, no
clean-URL config, and no 404 page** — serving `dist/` as-is works, and deep
links such as `<host>/#/architecture` load the right explainer. (A single
`index.html` is also why there are no per-route server routes to configure
on GitHub Pages or Cloudflare Pages.)

## GitHub Pages (owner-operated)

1. Build as above (`npm run website:build`).
2. In the repository settings → Pages, choose **Deploy from a branch**
   and select the branch/folder that contains the built `dist/` output
   (for example a dedicated `gh-pages` branch produced by the owner,
   not by CI).
3. Base path note: this build uses Vite `base: '/'`. For a project page
   served from `/<repo>/`, set `base` to `/<repo>/` in
   `packages/website/vite.config.ts` before rebuilding, or use a
   custom domain so root paths resolve.

## Cloudflare Pages (owner-operated)

1. Build as above, or connect the repository in the Cloudflare Pages
   dashboard with build command `npm run website:build` and output
   directory `packages/website/dist`.
2. Leave analytics/beacon features off (ADR-035).

## Notes

- The site is **not** embedded in the SEA binary and never copied by
  `scripts/release.ts`; `packages/web` remains the only SEA-served UI.
- External publication, DNS changes and custom domains stay
  owner-gated (OWNER-ACTIONS).
- Social preview tags (`og:*`, `twitter:*`) ship in `index.html` with a
  site-relative `og:image`. At publish time the owner may set absolute
  `og:url` / `og:image` URLs for the public origin so crawlers that
  ignore relative URLs render previews correctly.
