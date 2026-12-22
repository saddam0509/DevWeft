# DevWeft website

The DevWeft home page and docs, built with [Astro Starlight](https://starlight.astro.build). Everything is static HTML: no tracking, no cookies, no server.

## Work on it

Needs Node.js 22.23.4 or newer (Node 24 is fine).

```bash
cd site
npm ci          # or npm install the first time
npm run dev     # http://localhost:4321/DevWeft/
```

## Check it

```bash
npm run check   # builds the site, then checks every internal link and anchor
```

## Where things are

| Path | What it is |
|---|---|
| `src/pages/index.astro` | The home page (layout in `src/layouts/Landing.astro`, styles in `src/styles/site.css` and `home.css`, scripts in `src/scripts/`) |
| `src/components/TeamBoard.astro` | The hero illustration of a team at work |
| `src/data/setups.ts` | The starter setups, kept in step with `packages/devweft/recipes/*.json` |
| `src/content/docs/docs/*.md(x)` | The docs pages |
| `astro.config.mjs` | Site title, sidebar, links |
| `src/styles/brand.css` | Brand colours and fonts (from `brand.tokens.json`) |
| `src/assets/` | Screenshots and the logo |
| `scripts/check-links.mjs` | The link checker |

To add a page, create a `.md` file under `src/content/docs/docs/` with a `title` and `description` at the top, then add it to the sidebar in `astro.config.mjs`.

## Rules for the content

- Say only what the product does today, and label anything planned as planned.
- Every command on the site must work as written. Test a new one before adding it.
- Screenshots come from a scratch demo project with sample data. Say so where they appear.
- No analytics or third-party scripts.

## Publish it (free)

The same source builds for any host. Two settings decide the address:

| Host | `SITE_URL` | `BASE_PATH` |
|---|---|---|
| GitHub Pages project site | `https://saddam0509.github.io` | `/DevWeft` (the default) |
| Cloudflare Pages, or your own domain | `https://<your-domain>` | `/` |

**GitHub Pages:** in the repository's Settings → Pages, set Source to GitHub Actions, then add the workflow from the handover's `optional/site.yml` as `.github/workflows/site.yml`. It builds `site/` and publishes on each push to `main` that changes `site/`.

**Cloudflare Pages:** connect the repository, then set

- Root directory: `site`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variables: `SITE_URL=https://<your-project>.pages.dev`, `BASE_PATH=/`, `NODE_VERSION=24`

## Licences

Site content is Apache-2.0, like DevWeft. The Geist fonts are under the SIL Open Font License (`src/fonts/OFL-Geist.txt`).
