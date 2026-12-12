# SEA Notices Retest — evidence

**Task:** Agent Manager task `aeeed0da` (IMPL SEA-RETEST). **State: PASS.**
**Date:** 2026-12-13 local. **Worker model:** omniroute/coding-free-fallback.
**Skills applied:** none (verification only, per task mandate).

## Baseline (verified)

- Worktree reset hard to `docs/foundation` commit `d551b87` before any work:
  `git rev-parse HEAD` == `d551b8731b64fdd9fcb5d82f2d1aca8fcc820e8f`.
- Working tree clean, no product source edited, no commit or push, nothing published.
- `openspec/` + `scripts/sea.ts` contain `SEA_NOTICES_ASSET_KEY`
  (`scripts/sea.ts:42`, line 138); keyed under `THIRD-PARTY-NOTICES.md` in the
  sea-config `assets` map (`scripts/sea.ts:135-139`).
- Licences source: repo-root `THIRD-PARTY-NOTICES.md` (122 lines, 55 rows visible,
  first entry `@alcalzone/ansi-tokenize` 0.3.2 MIT; last `yoga-layout` 3.2.1 MIT).

## 1. Environment and build (Node 26)

Default PATH node is `v24.21.0` (cannot build SEA via `--build-sea`); Node `v26.15.0`
from `~/.nvm/versions/node/v26.15.0/bin` was prepended to PATH for this run only.
No system package was installed; nothing global changed.

```text
$ export PATH="$HOME/.nvm/versions/node/v26.15.0/bin:$PATH"
$ node --version
v26.15.0
$ git rev-parse HEAD
d551b8731b64fdd9fcb5d82f2d1aca8fcc820e8f
$ npm ci --ignore-scripts   # added 85 packages, 0 vulnerabilities
$ npm run sea -- --out /tmp/devweft-sea-notices-retest-sadi/out
sea: built devweft (155697568 bytes, unsigned) with Node v26.15.0
sea: checksums in SHA256SUMS
```

`npm run sea` runs `scripts/sea.ts`, which builds the web UI first (step 0),
embeds `packages/web/dist/*` plus `THIRD-PARTY-NOTICES.md` under key
`THIRD-PARTY-NOTICES.md`, then injects via `node --build-sea` on Node 26.

`dist/sea-config.json` assets:
- `THIRD-PARTY-NOTICES.md`, `index.html`, and 5 hashed web assets
  (`assets/index-37eRyrat.js`, `assets/layout-fetched-CCF6aW61.js`,
  `assets/drag-measure-D2tbN4pQ.js`, `assets/measure-DcJuXnvF.js`,
  `assets/index-7XH7r3oj.css`).

```text
$ cat /tmp/devweft-sea-notices-retest-sadi/out/SHA256SUMS
05a2aa0e9a5e938e7954b4717d8813fd6dd1ad61b919242ec10a5e13a9c95a88  devweft
```

## 2. Isolated install (binary alone)

Only the binary was copied into an empty alone-dir under `/tmp`; no `dist/`,
`node_modules/`, `index.html`, or anything else beside it.

```text
$ INSTALL_ROOT=/tmp/devweft-sea-notices-retest-sadi
$ cp out/devweft "$INSTALL_ROOT/alone/devweft"
$ chmod +x "$INSTALL_ROOT/alone/devweft"
$ ls "$INSTALL_ROOT/alone/"
devweft           # home/ created only later as scratch DEVWEFT_HOME
$ sha256sum out/devweft alone/devweft
05a2aa0e9a5e938e7954b4717d8813fd6dd1ad61b919242ec10a5e13a9c95a88  (both identical)
```

## 3. `about --licences` from the alone-dir

Run from the alone-dir so nothing else on disk could supply licence entries.

```text
$ ./devweft about --licences                 exit:0   → 54 real licence lines
$ ./devweft about --licences --json          JSON_EXIT:0   → array of 54 objects
```

Sample output (`about --licences`):
```
@alcalzone/ansi-tokenize 0.3.2 MIT
ansi-escapes 7.3.0 MIT
...
yoga-layout 3.2.1 MIT
```

JSON is an array of `{name, version, license}` objects; first entry
`@alcalzone/ansi-tokenize 0.3.2 MIT`, last entry `yoga-layout 3.2.1 MIT`.
Entry count: **54** (plain lines and JSON objects agree). No empty output,
no 501-path error, no silent degradation.

## 4. Serve + `/v1/about/licences` on a free loopback port

Scratch `DEVWEFT_HOME` under `/tmp` (never the real roots). Free loopback port
`127.0.0.1:44872` (ports `4173` and `44851` were left listening and untouched
throughout).

```text
$ DEVWEFT_HOME=/tmp/devweft-sea-notices-retest-sadi/home \
  ./devweft serve --port 44872
devweft serve: sandbox L1
devweft serve listening on http://127.0.0.1:44872
```

`devweft ui` printed a fresh one-time bootstrap URL (HTTP 303 → `/` setting
`dw_session` cookie). Fetching `GET /v1/about/licences` with that session
cookie:

```text
$ curl ... -b dw_session cookie http://127.0.0.1:44872/v1/about/licences
HTTP: 200
{"licences":[{"name":"@alcalzone/ansi-tokenize","version":"0.3.2","license":"MIT"}, ...]}
```

**HTTP status: 200**, body key `licences`, **54 entries** matching the local
`about --licences` count exactly. Controller log shows only sandbox L1 and the
optional-playwright browser-checks notice (playwright is an optional
peer not loaded here — expected; does not affect licences).

Optional D4 — non-TTY `tui` (piped stdin) bounded one-shot:

```text
$ timeout 10 env DEVWEFT_HOME=/tmp/devweft-sea-notices-retest-sadi/home ./devweft tui --project demo < /dev/null
exit:0   (bounded, within 10s)
$ timeout 10 env DEVWEFT_HOME=/tmp/devweft-sea-notices-retest-sadi/home ./devweft tui < /dev/null
exit:0
```

Server was stopped after verification (`kill` of pid from serve.pid); port
`44872` released. `:4173` and `:44851` unchanged.

## Result

| Check | Result |
|---|---|
| HEAD == d551b87 | yes |
| `SEA_NOTICES_ASSET_KEY` in openspec + scripts/sea.ts | yes |
| Node 26 + vite available | yes (Node v26.15.0 via nvm; `npm ci`) |
| SEA build exit / artefact | exit 0, `devweft` 155,697,568 bytes |
| `about --licences` exit / count / real entries | exit 0, 54 entries, not empty / not 501 |
| `about --licences --json` | exit 0, 54 objects |
| `GET /v1/about/licences` status / entries | 200, 54 entries |
| Non-TTY `tui --project demo` bounded exit | exit 0 (within 10s) |

**Conclusion: PASS.** The packaged binary alone (no source tree, no dist beside
it) exposes real third-party licence entries through `about --licences` and
live `GET /v1/about/licences` 200, confirming the SEA notices embed from
`docs/foundation` d551b87 works end-to-end.

No secrets, no private paths beyond `/tmp` test roots were recorded.