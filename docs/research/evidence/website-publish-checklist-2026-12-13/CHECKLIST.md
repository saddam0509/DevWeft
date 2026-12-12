# Website publish checklist — DevWeft marketing site (owner-operated)

**Task:** IMPL-AUDIT-08 · **Date:** 2026-12-13 · **Status: PREP ONLY — nothing
below has been published.** This pack prepares the owner publish; agents do
not publish, deploy, create DNS records, or enable hosting. Publication
remains an owner action (living `website` spec requirement "Free-host
instructions without publication", `packages/website/docs/DEPLOY.md`,
ADR-028/035).

**Base:** `origin/docs/foundation` @ `60ad0ae` (this worktree reset to that
ref before writing this pack).

**Sources:** living spec [`openspec/specs/website/spec.md`](../../../../openspec/specs/website/spec.md);
[`packages/website/docs/DEPLOY.md`](../../../../packages/website/docs/DEPLOY.md);
[`packages/website/index.html`](../../../../packages/website/index.html);
[`packages/website/vite.config.ts`](../../../../packages/website/vite.config.ts);
[`packages/website/src/App.tsx`](../../../../packages/website/src/App.tsx);
audit rows: [MATRIX.md row 9](../product-capability-audit-2026-12-12/MATRIX.md)
+ [FINDINGS.md](../product-capability-audit-2026-12-12/FINDINGS.md)
(`IMPL-AUDIT-08`); preview QA: [REPORT.md](../website-preview-qa-2026-12-12/REPORT.md)
(D4 publish-time note). Prechecks run for this pack are recorded in
[PRECHECKS.md](PRECHECKS.md).

**Local preview note:** `http://127.0.0.1:4173/` (loopback Vite preview,
see [PREVIEW.md](../website-preview-qa-2026-12-12/PREVIEW.md)) is for
owner review only. It is not a published URL, and no public tunnel or
exposure of it is authorised by this pack — publication happens only via
the owner-operated host in §1/§4.

**Hard boundaries:** owner publishes; no CI publishes (`.github/workflows/ci.yml`
runs `website:test` + `website:build` only — pinned by
`landing.test.ts` "CI gates the marketing package without publishing it");
no analytics/telemetry/beacon on the site (ADR-035); the marketing build is
never embedded in the SEA binary (`scripts/release.ts` fence,
`WEBSITE_WORKSPACE_REL_PATH`); CTAs stay absolute `github.com` URLs (never
same-origin paths).

---

## 0. Current state (verified 2026-12-13, this pack)

| Item | State | Evidence |
|---|---|---|
| Build | `npm run website:build` exits 0 → `packages/website/dist/` (5 files) | [PRECHECKS.md](PRECHECKS.md) §1 |
| Tests | `npm run website:test` 14/14 pass | [PRECHECKS.md](PRECHECKS.md) §1 |
| Entry / assets | `dist/index.html` + `dist/assets/index-*.js` (222.85 kB / 69.82 kB gz) + `dist/assets/index-*.css` (3.01 kB) + `dist/brand/devweft-mark.svg`, `devweft-wordmark.svg` | [PRECHECKS.md](PRECHECKS.md) §1 |
| Title / description | `<title>DevWeft — Many agents. One mission.</title>` (35 ch); description 110 ch, local-first claim, no free-forever promise | `packages/website/index.html` |
| Social meta today | `og:title`, `og:description` (= description), `og:type=website`, `twitter:card=summary`, `twitter:title/description` present; **`og:url` absent, `og:image` site-relative (`/brand/devweft-mark.svg`), `twitter:image` absent** | §2 below |
| Favicon | `/brand/devweft-mark.svg` (site-relative — fine at root, breaks under a subpath prefix, see §3) | built `index.html` |
| Vite base | `base: '/'` (root) | `packages/website/vite.config.ts` |
| CTAs in built output | Both absolute `https://github.com/saddam0509/DevWeft/blob/docs/foundation/…` (README + FIRST-10-MINUTES) | `App.tsx` + landing test |
| Telemetry | None in source or built HTML (no external `<script src>`, no analytics tokens) | [PRECHECKS.md](PRECHECKS.md) §2 |
| Live URL | **None. Not published.** No `github.io` / `pages.dev` / custom-domain URL exists anywhere in the repo. | grep, [PRECHECKS.md](PRECHECKS.md) §3 |

Until the owner completes §4, the honest claim is **"build verified,
not live"** (MATRIX row 9). Do not upgrade that wording on code
integration alone.

---

## 1. Decide the host + public origin FIRST (owner choice)

The origin choice determines two publish-time edits (§2: absolute
`og:url`/`og:image`) and possibly one build edit (§3: Vite `base`).
Pick exactly one row, write the chosen origin in the box, then follow
that column only. DEPLOY.md documents both hosts; this pack does not
recommend spending — both are free tiers at time of writing, but the
owner confirms current terms/limits in the host dashboard (terms can
change; no agent asserts them).

| # | Host option (owner-operated) | Public origin the owner gets | `base` needed? | Publish mechanics (owner) |
|---|---|---|---|---|
| **A** | **GitHub Pages — project site** (repo `saddam0509/DevWeft`) | `https://saddam0509.github.io/DevWeft/` | **Yes** — set `base: '/DevWeft/'` in `packages/website/vite.config.ts`, rebuild (DEPLOY.md step 3). Root-built output 404s its JS/CSS under the prefix (§3 proof). | Settings → Pages → "Deploy from a branch" → branch/folder holding built `dist/` (e.g. owner-made `gh-pages` branch). No CI deploy action. |
| B | **GitHub Pages — custom domain** | `https://<owner-domain>/` | No (`base: '/'` as-is) | As A, plus: DNS `CNAME`/`A` records at the registrar (owner), `CNAME` file in the published branch, Pages custom-domain field. DNS/enforcement = owner-only. |
| C | **Cloudflare Pages — `*.pages.dev`** | `https://<project>.pages.dev/` (owner names the project, e.g. `devweft`) | No (`base: '/'` as-is) | Dashboard: connect repo **or** upload `dist/` directly. If repo-connected: build command `npm run website:build`, output dir `packages/website/dist`. Leave analytics/beacon **off** (ADR-035, DEPLOY.md). |
| D | **Cloudflare Pages — custom domain** | `https://<owner-domain>/` | No | As C, plus custom-domain attach + DNS in Cloudflare (owner). |

> **Chosen origin (owner fills in before §2):** `https://____________________/`
> Host row: ____ · Date decided: ____________

Notes the owner should weigh (from repo evidence, not marketing):

- **A costs a rebuild with a different `base`** and bakes `/DevWeft/` into
  every asset URL; moving to a custom domain later means rebuilding again.
  B/C/D serve at root, so today's verified `dist/` is publishable as-is
  (only §2 meta edits needed).
- **No custom domain is registered in this repo.** If the owner wants one,
  that purchase/DNS step is owner-only and out of this pack (§5).
- Either host serves the same `dist/`; nothing in the site is
  host-specific (no router, no server code, no env vars).

---

## 2. Publish-time absolute URLs — exact edits (do at publish, not before)

Today's `packages/website/index.html` (and built `dist/index.html`) has a
site-relative `og:image` and no `og:url` / `twitter:image`. Crawlers that
ignore relative URLs (DEPLOY.md "Notes", preview-QA D4) will render no
preview image until these are absolute. **The owner sets them at publish
time for the chosen origin** — agents must not guess an origin into source.

Let `<ORIGIN>` = the chosen public origin **without** a trailing path
segment beyond `/` — e.g. `https://saddam0509.github.io/DevWeft` (row A),
`https://devweft.pages.dev` (row C), `https://example.com` (rows B/D).
Let `<IMAGE>` = `<ORIGIN>/brand/devweft-mark.svg`.

Edit `packages/website/index.html` `<head>` (then rebuild — do **not**
hand-edit `dist/`, it is regenerated and gitignored):

```html
<!-- add / change these four lines; keep title/description byte-identical -->
<meta property="og:url" content="<ORIGIN>/" />
<meta property="og:image" content="<ORIGIN>/brand/devweft-mark.svg" />
<meta name="twitter:image" content="<ORIGIN>/brand/devweft-mark.svg" />
<meta property="og:site_name" content="DevWeft" />
```

Rules (all verified against the living spec + landing tests):

1. `og:description` and `twitter:description` MUST stay **identical** to
   `meta name="description"` — the social-preview test pins this. Do not
   paraphrase at publish time.
2. `twitter:card` stays `summary` unless the owner deliberately adopts a
   large-image card (that needs a raster 1200×630 creative — see §2.1).
3. No free-forever provider claim may enter any social tag (spec:
   "Social preview metadata matches accurate landing claims"; the test
   rejects `free forever` variants).
4. No third-party analytics/social SDK script may be added while editing
   the head (ADR-035; landing test scans for external `<script src>`).
5. After editing, re-run `npm run website:test` (must stay 14/14) and
   `npm run website:build`, then confirm the **built** `dist/index.html`
   carries the absolute URLs (`grep 'og:image' packages/website/dist/index.html`).

### 2.1 Known limitation: `og:image` is an SVG mark

The only brand creative today is `public/brand/devweft-mark.svg`
(612 B, `viewBox 0 0 64 64`) plus the wordmark (774 B, `320×72`). Many
social crawlers/preview renderers do not rasterise SVG `og:image`s, or
render them at tiny size. This pack does **not** invent a raster asset:

- **Minimum viable publish:** absolute SVG `og:image` per above. Some
  renderers will show no card image; text/title/description still carry.
- **Optional owner follow-up (separate change, not this pack):** export a
  1200×630 PNG `og` creative (mark + wordmark on pine) into
  `public/brand/`, point `og:image`/`twitter:image` at it, consider
  `twitter:card=summary_large_image`, add `og:image:width/height`.
  Requires an OpenSpec change if it alters the `website` spec's claims —
  flag to the architect; do not improvise artwork semantics here.

### 2.2 Optional head additions (owner's call, low value on a one-page site)

- `<link rel="canonical" href="<ORIGIN>/" />` — harmless, helps if a
  mirror/`www` variant appears. Not required by the living spec.
- `og:image:width` / `og:image:height` — only meaningful with a raster
  creative (§2.1); omit for the SVG.
- `<meta name="robots" …>` — omit; default indexing is intended for a
  public marketing page.

---

## 3. The `base` trap — root-absolute assets (proof, row A only)

Built `dist/index.html` emits root-absolute references only:

```
/brand/devweft-mark.svg   /assets/index-*.js   /assets/index-*.css
```

Served at origin root (rows B/C/D, or local `vite preview`) these resolve
correctly — verified by serving `dist/` alone in [PRECHECKS.md](PRECHECKS.md)
§2 (all 200, correct content types). Served under the GitHub Pages
project prefix `https://saddam0509.github.io/DevWeft/` (row A) they
resolve to `https://saddam0509.github.io/assets/…` → **404**, blank page.
DEPLOY.md already warns about this; the fix is the documented one-line
change:

```ts
// packages/website/vite.config.ts — row A only
base: '/DevWeft/',
```

then rebuild and re-run §2 step 5. Rows B/C/D: leave `base: '/'`
untouched. (The in-page `<img src="/brand/…">` tags in `App.tsx` likewise
rely on Vite rewriting/consumers serving at root; under row A the visual
check in §4 step 3 is what catches any miss.)

---

## 4. Owner publish sequence (checkboxes — owner ticks, agents do not)

### 4.0 Pre-publish (any machine)

- [ ] `git checkout docs/foundation` (or the integrated ref the owner
      chooses to publish from) and `git pull` — confirm HEAD.
- [ ] `npm ci --ignore-scripts` then `npm run website:test` → 14/14 pass.
- [ ] Record the chosen host row + origin in §1's box above.
- [ ] If row A: set `base: '/DevWeft/'` (§3). If rows B/C/D: confirm
      `base: '/'` unchanged.
- [ ] Apply §2 head edits in `packages/website/index.html` with
      `<ORIGIN>` = chosen origin; keep descriptions identical.
- [ ] `npm run website:build` → exit 0; `dist/` contains `index.html`,
      `assets/index-*.js`, `assets/index-*.css`, `brand/*.svg`.
- [ ] `grep 'og:image' packages/website/dist/index.html` shows the
      **absolute** `https://…/brand/devweft-mark.svg`; `og:url` present;
      no `gtag`/`plausible`/external script strings in `dist/`.
- [ ] (Optional, recommended) Serve `dist/` alone once locally
      (`npx vite preview --port 4173` from `packages/website`, or any
      static server pointed at `dist/`) and open it: hero, weave panel,
      proofs, footer all render; both CTAs visible. This is the
      dist-only check the living spec requires for CTA resolution.

### 4.1 Publish (host dashboard — owner only)

- [ ] **GitHub Pages (A/B):** Settings → Pages → source = branch/folder
      containing the built `dist/` output (owner-produced `gh-pages`
      branch or equivalent). Wait for the Pages build to report success.
      For B: add the custom domain + DNS records, verify in Settings.
- [ ] **Cloudflare Pages (C/D):** create project; either connect the repo
      (build command `npm run website:build`, output
      `packages/website/dist`) or direct-upload the verified `dist/`.
      Confirm **Web Analytics / beacon / automatic deployments from
      unreviewed branches are OFF** unless the owner consciously wants
      them (ADR-035: this site ships no telemetry — a host beacon would
      silently break that claim). For D: attach custom domain + DNS.
- [ ] Note the exact live URL and publish timestamp here:
      `https://______________________________` at `____________________`.

### 4.2 Post-publish verification (the "installed visual check" MATRIX row 9 requires)

Run against the **live origin**, not localhost. Record pass/fail per line;
any FAIL → fix source → rebuild → republish → re-check that line.

- [ ] `curl -sI <ORIGIN>/` → `200`, `content-type: text/html`.
- [ ] `curl -s <ORIGIN>/` → contains `<title>DevWeft`, absolute
      `og:url`, absolute `og:image=https://…/brand/devweft-mark.svg`,
      `twitter:image`. (Confirms §2 edits reached the deployed bytes.)
- [ ] `curl -sI <ORIGIN>/brand/devweft-mark.svg` → `200 image/svg+xml`;
      same for `devweft-wordmark.svg`. Favicon request (no 404).
- [ ] JS/CSS bundles referenced by the live HTML return `200` (no
      subpath-prefix 404s under row A — this is the §3 trap check).
- [ ] Desktop browser (≥1280 px): hero brand mark + wordmark, `h1`
      "Many agents. One mission, woven on your machine.", lede, both
      CTAs, weave panel with legible labels, three proofs, footer.
      Exactly one `main` landmark; no horizontal scroll.
- [ ] Mobile (390 px and 320 px): stacked layout, no horizontal overflow;
      weave in-SVG labels hidden at ≤480 px (D1 fix) with figcaption
      text still present; CTAs wrap without clipping; secondary CTA
      shows the ochre `:focus-visible` ring when tabbed to (D2 fix).
- [ ] Keyboard: Tab reaches both CTAs in order; focus outlines visible
      on both (primary pine hover/focus, secondary ochre outline).
- [ ] CTAs: "Get started — read the README" and "First 10 minutes guide"
      land on the `github.com/.../blob/docs/foundation/…` pages (200),
      **not** same-origin paths, **not** a paid upsell.
- [ ] Console: zero errors/warnings on load; zero third-party requests
      (Network tab shows only same-origin assets) — ADR-035 holdover.
- [ ] No-JS: disable JavaScript → `<noscript>` notice renders, page does
      not crash (acceptable SPA fallback, documented in `index.html`).
- [ ] Social preview: paste the live URL into the host-agnostic checks
      the owner trusts (e.g. X/Facebook/LinkedIn debugger or `curl` the
      meta tags). Expect (per §2.1) title/description correct; image may
      be absent/blank where the renderer refuses SVG — record which,
      do not treat as a publish failure unless the owner wants §2.1 done.
- [ ] `prefers-reduced-motion` emulation: no animation plays (CSS guard);
      nothing auto-plays regardless.
- [ ] HTTPS: origin serves over valid TLS with no mixed-content warnings;
      no asset loads over `http://`.

### 4.3 Record the publish (so "live" becomes a claim with evidence)

- [ ] Fill in §1 (host row + origin) and §4.1 (live URL + timestamp).
- [ ] Attach §4.2 results (curl outputs + viewport screenshots) to the
      evidence pack / relevant issue; update ROADMAP row 9 wording from
      "build verified, not live" only with that attachment in hand.
- [ ] Tell the architect so `PROJECT-STATUS.md` can record publication
      (workers never edit status files — AGENTS.md workflow).

---

## 5. Explicitly out of scope / owner-only follow-ups

- **No agent publishes, deploys, or touches DNS/hosting settings.** CI
  must stay publish-free (landing test pins this).
- **Custom domain purchase/registration** (rows B/D): owner action,
  registrar account required; this pack supplies only the final
  `og:url = https://<domain>/` substitution.
- **Raster `og` creative (1200×630 PNG)** and `summary_large_image`:
  optional follow-up, §2.1 — needs brand artwork + likely an OpenSpec
  change; not a publish blocker for the text-first preview.
- **Sitemap / `robots.txt` / analytics:** none exist today and none are
  required by the living `website` spec. Adding `robots.txt` is harmless
  but unnecessary for one page; adding analytics would **break**
  ADR-035/the no-telemetry requirement — do not.
- **Second pages / blog / docs portal:** the site has exactly one route.
  `vite preview` SPA fallback returns the landing for unknown paths
  locally; on Pages/Cloudflare the same single `index.html` is the whole
  site. Deep links beyond `/` do not exist and must not be assumed.

## 6. Rollback (owner)

Publication is a static folder; rollback = redeploy the previous verified
`dist/` (keep the pre-publish `dist/` from §4.0, or rebuild from the
pre-edit ref) to the same host slot, or remove the Pages source /
disconnect the Cloudflare project. No data, no database, no migration.
CTAs point at GitHub, so a bad publish cannot strand users inside a
broken app — worst case is a broken landing page fixed by redeploy.

---

*Evidence pack only. No site source was changed by IMPL-AUDIT-08; the
§2/§3 edits above are instructions for the owner at publish time.
Precheck execution record: [PRECHECKS.md](PRECHECKS.md).*
