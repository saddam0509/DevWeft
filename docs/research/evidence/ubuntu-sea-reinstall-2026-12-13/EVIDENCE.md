# Evidence: SEA reinstall + embedded UI proof on Ubuntu (isolated install)

Date: 2026-12-13 local / 2026-12-12 UTC. Device: this Ubuntu workstation (`sadi`).
Worktree: `sea-reinstall-embed` (`/home/sadi/Projects/DevWeft-worktrees/sea-reinstall-embed`),
AM task `c7862207` (IMPL SEA-REINSTALL). Base (must match, verified):
`9603c6e1e1976418ba8cf84680b900c0367186b7` on `docs/foundation`
(`docs: reflect packaged SEA UI embed in README and first-10 guide`).
The AM worktree initially held only an unrelated initial commit; it was
reset hard to the base SHA above before any work (`git reset --hard
9603c6e…`). No commit or push was made by this worker.

Skills applied: `graphify` (query before reads), `debugging-and-error-recovery`,
`security-and-hardening`, `incremental-implementation` (see finish report).

All installs and runs used isolated user-local paths only. No sudo, no
system packages, nothing published, tagged, or merged to `main`. The
real user data roots (`~/.local/share/devweft`, `~/.config/devweft`)
were not touched — scratch `DEVWEFT_HOME` only, verified below
(§6). The marketing preview on `:4173` was never signalled and stayed
listening throughout (checked before, during, and after).

**Headline result: packaged `GET /` now serves the embedded SPA from
the binary alone — `200` with `<title>DevWeft</title>` — closing the
honest limitation recorded in the 2026-12-12 evidence (§4.1 there:
`404 not-found`). No product defect was found; no product code was
edited. Only this evidence file was created.**

## 1. Environment and build (Node 26)

```text
$ export PATH="$HOME/.nvm/versions/node/v26.15.0/bin:$PATH"
$ node --version
v26.15.0
$ npm --version
11.21.3
$ git rev-parse HEAD
9603c6e1e1976418ba8cf84680b900c0367186b7
```

Node 26 is required for `--build-sea` (ADR-020 as amended; see
`docs/operations/SEA-PACKAGING.md`). The default `node` on PATH is
v24.21.0 and cannot build the SEA; the nvm v26.15.0 toolchain already
present on the host was used without installing anything. Graphify was
queried first (`graphify query "SEA embed web UI assets packaged
serve"`), then `SEA-PACKAGING.md` and the prior
`ubuntu-packaged-install-2026-12-12/EVIDENCE.md` were read.

```text
$ npm ci --ignore-scripts        # added 85 packages, 0 vulnerabilities
$ npm run sea
sea: built devweft (155671936 bytes, unsigned) with Node v26.15.0
sea: checksums in SHA256SUMS
$ cat dist/SHA256SUMS
e6c54632701646de904fc720cef89dc8e12f77f6d0280233de21ed3a280cd6a2  devweft
$ ls -lh dist/
SHA256SUMS  devweft (149M)  devweft.mjs  sea-config.json
$ ls packages/web/dist/ packages/web/dist/assets/
index.html
assets/drag-measure-B5i5bM93.js  assets/index-7XH7r3oj.css
assets/index-pd8lfQW2.js         assets/layout-fetched-CfeXoXz1.js
assets/measure-ZSptk_xj.js
$ grep -o '<title>[^<]*</title>' packages/web/dist/index.html
<title>DevWeft</title>
```

`npm run sea` itself runs the web build first (step 0 in
`scripts/sea.ts`): every built file is embedded via the sea-config
`assets` dictionary (`dist/sea-config.json` lists `index.html` plus the
five hashed assets). `dist/` and `node_modules/` are gitignored; the
working tree stayed clean apart from this evidence file.

## 2. Isolated install (binary alone)

```text
$ INSTALL_ROOT=/tmp/devweft-sea-reinstall-$USER   # /tmp/devweft-sea-reinstall-sadi
$ rm -rf "$INSTALL_ROOT"
$ mkdir -p "$INSTALL_ROOT"/{bin,home,repo,logs}
$ cp dist/devweft dist/SHA256SUMS "$INSTALL_ROOT/bin/"
$ chmod +x "$INSTALL_ROOT/bin/devweft"
$ (cd "$INSTALL_ROOT/bin" && sha256sum -c SHA256SUMS)
devweft: OK
$ sha256sum dist/devweft "$INSTALL_ROOT/bin/devweft"
e6c54632701646de904fc720cef89dc8e12f77f6d0280233de21ed3a280cd6a2  (both, identical)
$ find "$INSTALL_ROOT" -name dist -o -name index.html
(no output — no packages/web/dist beside the binary)
$ ls "$INSTALL_ROOT/bin/"
SHA256SUMS  devweft
```

Scratch project: `git init -b main` repo at
`/tmp/devweft-sea-reinstall-sadi/repo` with one commit (`771ccac hello`,
a one-line README). `DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home`
was exported for every installed-binary invocation below; the binary
was always invoked by its absolute install path.

## 3. Installed CLI without a controller

```text
$ devweft version            → devweft 0.1.0                              exit:0
$ devweft --version          → devweft 0.1.0                              exit:0
$ devweft --json --version   → {"devweft":"0.1.0","api":"1.0.0"}          exit:0
$ devweft --version --json   → {"devweft":"0.1.0","api":"1.0.0"}          exit:0
$ devweft help               → global listing (serve..help, exit codes)   exit:0
$ devweft --help             → same global listing                        exit:0
$ devweft help serve         → Usage: devweft serve [--remote-host …]     exit:0
$ devweft                    → devweft: missing command (+ usage)         exit:2
$ devweft doctor --json      → {"supported":true, paths under scratch home,
                                "platformTier":"Tier 1", checks:[]}       exit:0
$ devweft doctor             → Tier 1, L0/L1/L2 available                 exit:0
$ devweft status             → controller unreachable: no live controller
                                at …/home/data/livedata.json               exit:4
$ devweft setup detect       → controller unreachable (same)              exit:4
```

The bare-`--version` / bare-`help` behaviour fixed in the 2026-12-12
evidence (§2.1) holds in this rebuilt binary. `doctor --json` reports
the scratch-home paths (`config/data/logs/cache` under
`/tmp/devweft-sea-reinstall-sadi/home`), never the real roots.

## 4. Controller from the installed binary + client commands

A free loopback port was chosen by binding port 0
(`44851`); `:4173` (pid 171391) was confirmed listening before and
after and was never touched.

```text
$ nohup devweft serve --port 44851 >logs/serve.log 2>&1 &     # pid 297756
devweft serve: sandbox L1
devweft serve: browser checks unavailable (optional playwright not
  loadable here; supported source/npm mode: npm install
  --save-optional --save-exact playwright@1.65.2 &&
  npx playwright install chromium)
devweft serve listening on http://127.0.0.1:44851
$ cat home/data/livedata.json
{"port":44851,"pid":297756}
$ ss -tlnp | grep -E ':44851|:4173'
127.0.0.1:4173   pid=171391 (unchanged)
127.0.0.1:44851  pid=297756 (own child, bind loopback via --port)
```

```text
$ devweft status
controller: devweft 0.1.0 (api 1.0.0)
capabilities: tasks, events (SSE), config via devweft config      exit:0

$ devweft project add demo /tmp/devweft-sea-reinstall-sadi/repo
demo  /tmp/devweft-sea-reinstall-sadi/repo  main
onboard: devweft onboard --project demo skip|analyse|import|manual exit:0

$ devweft project list
demo  /tmp/devweft-sea-reinstall-sadi/repo  main                   exit:0

$ devweft task plan --project demo --id t1 --objective "Add a greeting"
t1  draft  task/t1-t1  attempt 0                                  exit:0

$ devweft task list --project demo
t1  draft  task/t1-t1  attempt 0                                  exit:0

$ devweft status --project demo
controller: devweft 0.1.0 (api 1.0.0)
project demo: 1 task(s)
  draft: 1                                                        exit:0
```

(Note: an early `task plan` probe without `--project` correctly
usage-errored with exit 2 and the `task plan` usage line; the
`--project demo` form above is the documented shape. No state was
created by the failed probe.)

### 4.1 `setup` (non-interactive, controller running)

```text
$ devweft setup detect --refresh
devweft setup detect
Scanned: 2026-12-12T19:27:00.448Z
Agents:
  opencode  installed  opencode v2.4.4 (~/.opencode/bin/opencode)
    sign-in unknown  43 models · omniroute 24 · opencode 11 · dsh 7 · ollama 1
  claude-code  installed  2.1.346 (Claude Code) (~/.local/bin/claude)  signed in
  codex  installed  codex-cli 0.177.1 (~/.local/bin/codex)  signed in
  gemini-cli  not installed
  cursor-agent  installed  grok 2.0.15 … (~/.local/bin/cursor-agent)
Gateways:
  omniroute  reachable at http://127.0.0.1:8080 · needs a key to list models
  magpie  unreachable
Local servers:
  ollama  reachable at http://127.0.0.1:11434  1 models
  lmstudio  unreachable
Environment keys (names only): (none found)
Device: cpuCores: 8  memoryGb: 30.5  gpu: unknown  recommendedWorkers: 2
exit:0

$ devweft setup plugins        # list only — nothing installed
tokeneconomizer  TokenEconomizer (MIT) …
  claude-code: installed · installable; opencode: installed · installable
egm  Elephant-Goldfish Model (Apache-2.0) …
  claude-code: installed · installable; opencode: state unknown · not installable
exit:0
```

## 5. Packaged UI from the binary alone (acceptance core)

Bootstrap is single-use: each `devweft ui` mints a fresh one-time
token; reusing one returns the honest 401 guidance page.

```text
$ FRESH=$(devweft ui)     # http://127.0.0.1:44851/ui?t=REDACTED (len 71)
$ curl -sS -i -c cookies.txt "$FRESH"
HTTP/1.1 303 See Other
location: /
set-cookie: dw_session=REDACTED; HttpOnly; SameSite=Strict; Path=/

$ curl -sS -i "$FRESH"    # reuse of the same one-time token
HTTP/1.1 401 Unauthorized
<title>DevWeft UI link expired</title> …
```

With the session cookie (and, separately, with the scratch
`Authorization: Bearer` api-token):

```text
$ curl -sS -i -b cookies.txt http://127.0.0.1:44851/
HTTP/1.1 200 OK
content-type: text/html; charset=utf-8
content-security-policy: default-src 'self'; script-src 'self'; …
x-content-type-options: nosniff
cache-control: no-cache
content-length: 463

<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>DevWeft</title>
    <script type="module" crossorigin src="/assets/index-pd8lfQW2.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-7XH7r3oj.css">
  </head>
  <body>
    <div id="root"></div>
    <noscript>DevWeft needs JavaScript enabled for this page.</noscript>
  </body>
</html>

$ curl -sS -o /dev/null -w '%{http_code}' -b cookies.txt http://127.0.0.1:44851/
200
$ grep -o '<title>[^<]*</title>'      (served body)
<title>DevWeft</title>                (count: 1)

$ curl -sS -i http://127.0.0.1:44851/          # no credentials
HTTP/1.1 401 Unauthorized
{"error":{"code":"unauthenticated","message":"missing or invalid credentials"}}

$ curl -sS -b cookies.txt http://127.0.0.1:44851/v1/version
HTTP/1.1 200 OK  {"api":"1.0.0","devweft":"0.1.0"}
$ curl -sS -i http://127.0.0.1:44851/v1/version   # no credentials
HTTP/1.1 401 Unauthorized  {"error":{"code":"unauthenticated",…}}
$ curl -sS -H "Authorization: Bearer <scratch api-token>" …/v1/version
HTTP/1.1 200 OK  {"api":"1.0.0","devweft":"0.1.0"}
$ curl -sS -b cookies.txt "…/v1/tasks?project=demo"
{"tasks":[{"id":"t1","projectId":"demo","objective":"Add a greeting",…,
  "status":"draft","branch":"task/t1-t1","attempt":0,…}]}
```

Hashed assets referenced by the served index, fetched with the same
cookie, are byte-identical to the files the SEA build embedded:

```text
GET /assets/index-pd8lfQW2.js → 200, text/javascript, 609473 bytes,
  cache-control: public, max-age=31536000, immutable
  sha256 89321e86c2a32f1ed7a3273000c5a87241b38d71703a238fb0b59f6146bcb510
  (identical served vs packages/web/dist/assets/index-pd8lfQW2.js)
GET /assets/index-7XH7r3oj.css → 200, text/css, 35058 bytes,
  cache-control: public, max-age=31536000, immutable
  sha256 85a240d27fa6ce7c75e469df4e915d53f84dbd9f170444ca311b7c061c4d34f6
  (identical served vs packages/web/dist/assets/index-7XH7r3oj.css)
```

Binary-alone property: the install root contains only `bin/devweft`
+ `SHA256SUMS` (plus `home/ logs/ repo/`); there is no
`packages/web/dist` beside the binary, and `find` for `index.html`
under the install root returns nothing, yet `GET /` and both hashed
assets above return `200` from the running installed binary. The
embedded set is exactly the sea-config `assets` recorded in §1.

## 6. Stop, restart, persistence; real data untouched; stopped state

Only the children this test started were stopped (by pid from
`livedata.json`); no other `devweft serve` process was signalled.
Restart against the same scratch home on a new free port preserved
the project and task, and the embedded UI served again:

```text
$ kill 297756            # first serve (port 44851); :4173 still 200
$ nohup devweft serve --port 52617 >logs/serve-restart.log 2>&1 &  # pid 300472
devweft serve listening on http://127.0.0.1:52617
$ cat home/data/livedata.json → {"port":52617,"pid":300472}
$ devweft status / project list / task list --project demo
  → demo + t1 draft task/t1-t1 attempt 0 (preserved)          exit:0
$ FRESH2=$(devweft ui); curl bootstrap → 303 + dw_session
$ curl -b cookies2.txt http://127.0.0.1:52617/
  → 200, <title>DevWeft</title>
$ curl -b cookies2.txt …/assets/index-pd8lfQW2.js → 200
$ kill 300472            # clean shutdown; process gone
$ ps aux | grep devweft-sea-reinstall-sadi/bin/devweft
  → (no rows — no orphan processes left)
$ curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:4173/
200   (marketing preview never disrupted)
```

Scratch home holds only `config/api-token`, `data/devweft.db{,-shm,-wal}`,
`data/livedata.json`, `data/ui-url.txt`, `logs/controller.jsonl`.
Real user data is byte-identical to the pre-test snapshot (mtimes and
md5 unchanged):

```text
~/.local/share/devweft/devweft.db       2026-12-10 14:35:39  md5 f5b5d2e5…56
~/.config/devweft/api-token             2026-12-10 14:34:51  md5 1ea52e0d…31
~/.local/share/devweft/livedata.json    2026-12-11 16:14:57  (unchanged)
~/.local/share/devweft/ui-url.txt       2026-12-11 16:14:57  (unchanged)
```

### Installed artefact left in place (stopped)

- Binary: `/tmp/devweft-sea-reinstall-sadi/bin/devweft`
  (SHA-256 `e6c54632701646de904fc720cef89dc8e12f77f6d0280233de21ed3a280cd6a2`,
  `devweft: OK` against its `SHA256SUMS`), plus `home/ logs/ repo/`.
- State: **stopped** — no `serve` process is running from this install
  (both test serves, pids 297756 and 300472, were killed by pid and
  verified gone; ports 44851/52617 are free). No orphan background
  process was left without a recorded PID/port.
- If a long-lived preview is wanted, the architect can request a
  clearly named managed terminal; suggested command:
  `DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home
  /tmp/devweft-sea-reinstall-sadi/bin/devweft serve` (ephemeral
  loopback port from `livedata.json`, then `devweft ui`).
  This worker did not leave one running.

## 7. Result

| Check | Result |
| --- | --- |
| Base SHA `9603c6e…` on `docs/foundation` (reset before work) | PASS |
| `npm ci --ignore-scripts` + `npm run sea` (Node v26.15.0) | PASS (`155671936` bytes, unsigned) |
| Isolated install + `sha256sum -c` in install dir | PASS (`e6c54632…`) |
| `version` / `--version` / `--json --version` (both orders) | PASS |
| `help`, `--help`, `help serve`, bare `devweft` (exit 2) | PASS |
| `doctor --json` (`supported: true`, Tier 1, scratch paths) | PASS |
| `status`/`setup detect` with no controller → exit 4 | PASS |
| Installed `serve` (loopback 44851, `livedata.json` pid 297756) | PASS |
| `status`, `project add/list`, `task plan/list`, `status --project` | PASS |
| `setup detect --refresh`, `setup plugins` (list only) | PASS |
| curl bootstrap 303 + `dw_session`; reuse → 401 | PASS |
| curl `GET /v1/version` (cookie & bearer) 200; no-auth 401 | PASS |
| **curl `GET /` packaged SPA from binary alone** | **PASS — 200, `<title>DevWeft</title>` (463 bytes)** |
| Hashed assets (`index-pd8lfQW2.js`, `index-7XH7r3oj.css`) | PASS — 200, byte-identical to built files |
| Stop own children only; restart persistence; UI after restart | PASS (pid 300472, port 52617, `GET /` 200 again) |
| Clean shutdown, no orphans; real `~/.local/share/devweft` untouched | PASS (md5/mtime identical) |
| Marketing preview `:4173` never disrupted | PASS (200 before/during/after) |

No product defect was found, so no OpenSpec change was opened and no
product code was edited (per the task's verification-first rule).
Remaining owner/architect items are unchanged: code signing and any
publishing stay owner-gated; related GitHub #29 was not closed.
M10-06 / OA-20 state was preserved (no worker/review task was touched).

## 9. Architect independent recheck (lease epoch 9)

Date: 2026-12-13. Holder: `architect-backup-grok` (`f1c1843a`).

Repeated on the same installed binary (`/tmp/devweft-sea-reinstall-sadi/bin/devweft`) with a fresh disposable `DEVWEFT_HOME`:

- `devweft ui` → one-time bootstrap URL
- `GET` bootstrap → HTTP 303 + `dw_session` cookie
- authenticated `GET /` → HTTP 200, `<title>DevWeft</title>`
- authenticated `GET /assets/index-pd8lfQW2.js` → HTTP 200
- `find …/bin -name index.html` → 0 (binary alone)

REVIEW `f83499b3` accepted. No product code changes required.
