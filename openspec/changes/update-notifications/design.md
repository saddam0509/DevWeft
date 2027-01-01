# Design

- Source of truth: `https://api.github.com/repos/saddam0509/DevWeft/releases/latest` (tag, html_url, assets, published_at). No auth, no cookies, User-Agent `devweft/<version>`. Timeout 5 s.
- Cache: `<dataDir>/update-check.json` {checkedAt, latest, url}. Re-check only when older than 24 h.
- Compare with the existing semver helper; pre-releases ignored.
- Install method: SEA binary ⇒ `process.execPath` is the devweft binary; npm ⇒ running from a `node_modules/devweft` path. Unknown ⇒ print manual steps.
- Binary update: download to a temp file in the data folder, verify SHA256 from the release's SHA256SUMS, then call the existing `runUpgradeCommand([tempPath])` (side-by-side install, version probe, atomic relink, rollback). On any failure nothing is replaced.
- Never auto-update silently; the user runs `devweft upgrade` or clicks "How to update".
