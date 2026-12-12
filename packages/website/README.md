# DevWeft website

Private marketing site for DevWeft (M13; ADR-029 amended). React 19 +
Vite static build reusing the exact `@devweft/web` pins (OA-16). This
package is **not** the local product UI (`packages/web`) and is never
embedded in the SEA binary.

```bash
npm run website:build   # production static build → packages/website/dist/
npm run website:test    # integration + landing contract tests (routes, CTA, tokens, no telemetry)
```

## Routes (hash)

The site is a single-page app with eight hash routes — no server rewrites,
no per-route HTML files, and no router history API. Hosting `dist/` as a
plain static folder serves every route: `#/` (home), `#/how-it-works`,
`#/audiences`, `#/architecture`, `#/providers`, `#/platforms`,
`#/open-source`, `#/get-started`.

Free-host steps (owner-operated GitHub Pages / Cloudflare Pages):
see [docs/DEPLOY.md](docs/DEPLOY.md).

Brand assets (original SVG, Apache-2.0) live in `public/brand/`.
No analytics or telemetry ship with this site (ADR-035).
