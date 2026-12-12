# IMPL-AUDIT-08 — prechecks (agent-run, 2026-12-13)

Execution record for [CHECKLIST.md](CHECKLIST.md) §0 claims. Everything
here ran locally in this worktree on `origin/docs/foundation` @ `60ad0ae`.
**No publish, deploy, DNS, or hosting action was performed. No site
source was modified.**

Node: `~/.nvm/versions/node/v24.21.0/bin/node` (v24.21.0; plain `node`
on this host resolves to a Python shim — see repo operating notes).
`node_modules` was linked from the sibling integration worktree
(`ln -sfn …/impl-audit-06-gate-refresh/node_modules node_modules`);
no `npm install`/`npm ci` was run by this task.

## 1. Build + tests (exit codes observed)

```
npm run website:test   → 14 pass / 0 fail / 0 skipped
  ✔ package manifest reuses the exact @devweft/web React/Vite pins
  ✔ vite config builds static output to dist
  ✔ document title contains DevWeft and there is exactly one main landmark
  ✔ hero presents DevWeft as the primary brand signal with an original SVG
  ✔ supporting sentence reflects the vision without a free-forever promise
  ✔ CTAs target hosted in-repo documentation on the integrated ref
  ✔ no analytics or telemetry scripts ship in source or index
  ✔ visual tokens live in package CSS, not purple-on-white AI defaults
  ✔ release asset selection names packages/website as excluded from the SEA (M13 fence)
  ✔ social preview metadata matches the landing description without free-forever claims
  ✔ CI gates the marketing package without publishing it
  ✔ free-host instructions name the artifact, the host, and owner publication
  ✔ weave SVG labels are hidden at phone widths (D1) but aria-label and figcaption remain
  ✔ secondary CTA has the ochre focus ring and a padded hit target (D2)

npm run website:build  → exit 0 (vite v8.4.2, 118 ms)
  dist/index.html                   1.43 kB │ gzip:  0.53 kB
  dist/assets/index-DF-FkvgY.css    3.01 kB │ gzip:  1.06 kB
  dist/assets/index-elu6vFpV.js   222.85 kB │ gzip: 69.82 kB
```

`dist/` contents (gitignored): `index.html`, `assets/index-*.css`,
`assets/index-*.js`, `brand/devweft-mark.svg`, `brand/devweft-wordmark.svg`.
This matches the preview-QA build record (same JS size class, 222.73 kB
there vs 222.85 kB here — hash churn only).

## 2. Dist-only serving + meta audit

`packages/website/dist/` served alone over loopback HTTP (plain static
file server, no repo checkout involved):

```
GET /                          200 text/html
GET /index.html                200 text/html
GET /brand/devweft-mark.svg    200 image/svg+xml
GET /assets/index-elu6vFpV.js  200 text/javascript
```

Built `index.html` asset references (all root-absolute — the §3 trap):

```
href="/brand/devweft-mark.svg"
src="/assets/index-elu6vFpV.js"
href="/assets/index-DF-FkvgY.css"
```

Meta audit of built `dist/index.html` (current source, pre-publish):

```
og:url present?        false
og:image absolute?     false       value: /brand/devweft-mark.svg
twitter:image present? false
twitter:card           summary
canonical present?     false
og:image:width/height? false
og:site_name?          false
robots meta?           false
vite base              /
title chars            35   "DevWeft — Many agents. One mission."
description chars      110  "DevWeft — a local-first, open-source platform that runs multiple AI agents together under a single controller."
favicon                /brand/devweft-mark.svg
external scripts       false
analytics tokens       false   (gtag|plausible|clarity|posthog scan)
```

Brand creatives: `devweft-mark.svg` 612 B (`viewBox 0 0 64 64`),
`devweft-wordmark.svg` 774 B (`viewBox 0 0 320 72`) — SVG only, no raster
(CHECKLIST §2.1).

## 3. "No live URL exists" check

Repo-wide grep for `github.io` / `pages.dev` / a `devweft.<tld>` domain in
Markdown/HTML/TS (excluding `node_modules`/`graphify-out/`) returned no
published-site URL. The only absolute site-origin references are the two
CTA hrefs to `github.com/saddam0509/DevWeft/blob/docs/foundation/…`
(`README.md`, `docs/operations/FIRST-10-MINUTES.md`). CI
(`.github/workflows/ci.yml` lines 30–33) runs `website:test` +
`website:build` only; no Pages/Cloudflare deploy action exists
(`landing.test.ts` pins their absence).

## 4. What was NOT done

- No `og:url`/`og:image` edit (origin undecided — CHECKLIST §1/§2 are
  owner instructions, intentionally unapplied).
- No `vite.config.ts` base change (host row A decision pending).
- No hosting dashboard, DNS, domain, or publish action of any kind.
- No site source, spec, ADR, or status file modified. `dist/` is
  gitignored build output from the verification build above.

## Skills applied

- `graphify` — `graphify query "website publish og image deploy"` before
  reading website sources; located `DEPLOY.md`, `vite.config.ts`,
  `src/main.tsx`, `App.tsx` in one scoped subgraph.
- `frontend-ui-engineering` — not loaded: this pack is an evidence
  checklist, not UI construction. (Recorded per WORKER-PROCEDURE:
  skills list from the task was empty beyond the standing repo rules;
  the two above are what was actually used.)
