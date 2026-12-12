# DevWeft website

Private marketing site for DevWeft (M13; ADR-029 amended). React 19 +
Vite static build reusing the exact `@devweft/web` pins (OA-16). This
package is **not** the local product UI (`packages/web`) and is never
embedded in the SEA binary.

```bash
npm run website:build   # production static build → packages/website/dist/
npm run website:test    # landing contract tests (title, landmark, CTA, no telemetry)
```

Free-host steps (owner-operated GitHub Pages / Cloudflare Pages):
see [docs/DEPLOY.md](docs/DEPLOY.md).

Brand assets (original SVG, Apache-2.0) live in `public/brand/`.
No analytics or telemetry ship with this site (ADR-035).
