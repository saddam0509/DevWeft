# Evidence: packaged DevWeft install on Ubuntu (isolated paths)

Date: 2026-12-12 (UTC). Device: this Ubuntu workstation (`sadi`).
Worktree: `task/ubuntu-packaged-install`, base `ccc1da3`
(`docs(ops): drop Grok cutover from owner-gated next-step list`).
Task: AM `0c67f068` (IMPL UBUNTU-INSTALL). Skills applied: `graphify`.

All installs and runs used isolated user-local paths only. No sudo, no
system packages, nothing published, tagged, or merged to `main`. The
real user data roots (`~/.local/share/devweft`, `~/.config/devweft`)
were not touched — scratch `DEVWEFT_HOME` only, verified below.

## 1. Environment and build

```text
$ node --version   (PATH=$HOME/.nvm/versions/node/v26.15.0/bin)
v26.15.0
$ npm --version
11.21.3
$ bwrap --version
bubblewrap 0.11.1
```

Node 26 is required for `--build-sea` (ADR-020 as amended). The default
`node` on PATH (v24) cannot build the SEA; the nvm v26.15.0 toolchain
was used without installing anything.

```text
$ npm ci --ignore-scripts     # 85 packages, 0 vulnerabilities
$ npm run web:build           # packages/web/dist/{index.html,assets}
$ npm run sea
sea: built devweft (154951024 bytes, unsigned) with Node v26.15.0
sea: checksums in SHA256SUMS
$ cat dist/SHA256SUMS
3ac5c1d9720fd4b389bee70b89b82c56819fe0127f6ce010109569558e22ce5c  devweft
```

Isolated install (checksum re-verified after copy):

```text
$ mkdir -p /tmp/devweft-install-test-sadi/{bin,home,repo,logs}
$ cp dist/devweft dist/SHA256SUMS /tmp/devweft-install-test-sadi/bin/
$ chmod +x /tmp/devweft-install-test-sadi/bin/devweft
$ (cd /tmp/devweft-install-test-sadi/bin && sha256sum -c SHA256SUMS)
devweft: OK
SHA256 3ac5c1d9720fd4b389bee70b89b82c56819fe0127f6ce010109569558e22ce5c
        (identical in dist/ and in the install copy)
```

Scratch project: `git init -b main` repo at
`/tmp/devweft-install-test-sadi/repo` with one commit (`hello` README).

## 2. Installed CLI: version / help / doctor (no controller)

`DEVWEFT_HOME=/tmp/devweft-install-test-sadi/home`:

```text
$ devweft version
devweft 0.1.0
exit:0

$ devweft --version
devweft 0.1.0
exit:0

$ devweft --json --version
{"devweft":"0.1.0","api":"1.0.0"}
exit:0

$ devweft --version --json
{"devweft":"0.1.0","api":"1.0.0"}
exit:0

$ devweft help
Usage: devweft [global options] <command> [options]
Commands:
  serve [--remote-host <host>]  start the controller and loopback API ...
  ... (full global listing incl. exit-code table)
exit:0

$ devweft                      # no arguments — usage error
devweft: missing command       (stderr, usage on stderr)
exit:2

$ devweft --help               # unchanged: global listing, exit 0
$ devweft help serve           # unchanged: per-command usage only, exit 0

$ devweft doctor --json
supported=True platformTier=Tier 1 checks=[]
paths={config: /tmp/devweft-install-test-sadi/home/config,
       data:   /tmp/devweft-install-test-sadi/home/data,
       logs:   /tmp/devweft-install-test-sadi/home/logs,
       cache:  /tmp/devweft-install-test-sadi/home/cache}
exit:0

$ devweft status               # no controller running yet
devweft: controller unreachable: no live controller at
  /tmp/devweft-install-test-sadi/home/data/livedata.json
  (start one with: devweft serve)
exit:4

$ devweft setup detect         # no controller running yet
devweft setup: controller unreachable: ... (same discovery file)
exit:4
```

### 2.1 Bug found and fixed in this worktree

Before the fix, the **pre-fix** installed binary behaved as follows
(recorded 2026-12-12 from the `ccc1da3` build, SHA-256
`6baf62b2…`):

```text
$ devweft --version      # printed FULL HELP, exit 0 — no version string
$ devweft help           # "devweft: missing command", exit 2
```

`parseGlobal` mapped the bare `--version` token to the `help` flag, so
`runCli` printed the global `USAGE` before the version case could run;
the CI `sea` smoke step (`./dist/devweft --version`) exited 0 while
checking nothing (false-green gate). Bare `help` contradicted its own
code comment. Fixed under OpenSpec change
`ubuntu-packaged-install-cli-version-help` (ADR-036; routine approval
under the continuous-development mandate — no new dependency, spend,
install, or ADR change; ADR-016/ADR-020 already approve this shape):

- `parseGlobal` records `--version` separately (`versionFlag`);
  `runCli` answers text/JSON version before the help branches.
  `devweft version --help`/`-h` keeps its M9-03 per-command meaning.
- Bare `help` (no target) prints the global listing, exit 0.
  Bare `devweft` (no arguments) remains a usage error, exit 2.
- Diff: `packages/devweft/src/cli/index.ts` (+31/−5) plus tests in
  `packages/devweft/src/version.test.ts` and
  `packages/devweft/src/cli/cli.test.ts`. No serve/client/API change;
  the npm install path benefits identically (shared parser).

Verification (post-fix, Node 26): `version.test.ts` 4/4 pass
(incl. new bare-`--version` text/JSON cases, both flag orders);
`cli.test.ts` 25/25 pass (incl. new bare-`help`/no-args case);
`npm run lint` exit 0; `npm run typecheck` exit 0;
`openspec validate ubuntu-packaged-install-cli-version-help --strict`
valid; `openspec validate --all --strict` 45/45.

## 3. Controller from the installed binary + client commands

```text
$ nohup devweft serve >logs/serve.log 2>&1 &     # pid 179660
devweft serve: sandbox L1
devweft serve: browser checks unavailable (optional playwright not
  loadable here; supported source/npm mode: npm install
  --save-optional --save-exact playwright@1.65.2 &&
  npx playwright install chromium)
devweft serve listening on http://127.0.0.1:46795
$ cat home/data/livedata.json
{"port":46795,"pid":179660}
```

Process list (own child only):

```text
179660 node-MainThread /tmp/devweft-install-test-sadi/bin/devweft serve
```

Client commands against the scratch home (all exit 0):

```text
$ devweft status
controller: devweft 0.1.0 (api 1.0.0)
capabilities: tasks, events (SSE), config via devweft config

$ devweft status --project demo          # persistence across restarts
controller: devweft 0.1.0 (api 1.0.0)
project demo: 1 task(s)
  ready: 1

$ devweft task list --project demo
t1  ready  task/t1-t1  attempt 0

$ devweft project list
demo  /tmp/devweft-install-test-sadi/repo  main
```

(Registration on the first run: `project add demo <scratch repo>`
printed `demo  /tmp/devweft-install-test-sadi/repo  main` plus the
`onboard:` hint, exit 0; `task plan --id t1 --objective "Add a
greeting"` → `t1 draft task/t1-t1 attempt 0`, then `ready`.)

### 3.1 `setup` (non-interactive, controller running)

```text
$ devweft setup detect --refresh
devweft setup detect
Scanned: 2026-12-12T18:11:21.049Z
Agents:
  opencode  installed  opencode v2.4.4 (~/.opencode/bin/opencode)
    sign-in unknown  43 models · omniroute 24 · opencode 11 · dsh 7 · ollama 1
  claude-code  installed  2.1.346 (Claude Code) (~/.local/bin/claude)  signed in
  codex  installed  codex-cli 0.177.1 (~/.local/bin/codex)  signed in
  gemini-cli  not installed
  cursor-agent  installed  grok 2.0.15 ... (~/.local/bin/cursor-agent)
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
tokeneconomizer  TokenEconomizer (MIT) ... claude-code: installed ·
  installable; opencode: installed · installable
egm  Elephant-Goldfish Model (Apache-2.0) ... claude-code: installed ·
  installable; opencode: state unknown · not installable
exit:0
```

## 4. Local app URL opened with curl

Bootstrap is single-use: each `devweft ui` (and each `serve` start)
mints a fresh one-time token; reusing one returns the honest 401
"link expired" guidance page.

```text
$ FRESH=$(devweft ui)     # http://127.0.0.1:46795/ui?t=REDACTED
$ curl -sS -i -c cookies.txt "$FRESH"
HTTP/1.1 303 See Other
location: /
set-cookie: dw_session=REDACTED; HttpOnly; SameSite=Strict; Path=/

$ curl -sS -i "$FRESH"    # reuse of the same one-time token
HTTP/1.1 401 Unauthorized
<title>DevWeft UI link expired</title> ...

$ curl -sS -b cookies.txt http://127.0.0.1:46795/v1/version
HTTP/1.1 200 OK
{"api":"1.0.0","devweft":"0.1.0"}

$ curl -sS -H "Authorization: Bearer <scratch api-token>" \
    http://127.0.0.1:46795/v1/version
{"api":"1.0.0","devweft":"0.1.0"}

$ curl -sS -H "Authorization: Bearer <scratch api-token>" \
    "http://127.0.0.1:46795/v1/tasks?project=demo"
{"tasks":[{"id":"t1","projectId":"demo",...,"status":"ready",...}]}

$ curl -sS -i http://127.0.0.1:46795/v1/version     # no credentials
HTTP/1.1 401 Unauthorized
{"error":{"code":"unauthenticated","message":"missing or invalid credentials"}}
```

### 4.1 Packaged UI assets — honest limitation (documented, not faked)

```text
$ curl -sS -b cookies.txt http://127.0.0.1:46795/
HTTP/1.1 404 Not Found
{"error":{"code":"not-found","message":"not found"}}
```

The SEA binary embeds no web assets, and `serve.ts` resolves the UI
dist relative to `import.meta.url` (`../../../web/dist`), which does
not resolve inside the SEA blob — placing `packages/web/dist` beside
the binary (multiple layouts probed) does not change this. This is
the pre-documented packaged-mode scope: the living
`repository-build` spec allows either `GET /` 200 (assets embedded)
**or** the honest API `not-found` envelope (not embedded), and
`scripts/sea-smoke.mjs` records the same limitation. The bootstrap
handoff (303 + `dw_session`) and the authenticated API both work —
only the static SPA shell is absent from the single file. Embedding
assets via SEA `assets` + `node:sea` `getAsset` is a separate
packaging change; recorded here as an open follow-up, not hidden.

## 5. Stop, restart, persistence; real data untouched

Only the children this test started were stopped (by pid from
`livedata.json`/`serve.pid`); no other `devweft serve` process was
signalled. Restart against the same scratch home (new pid 179995,
port 35319) preserved the project and task:

```text
$ devweft task list --project demo     # after restart
t1  ready  task/t1-t1  attempt 0
$ devweft project list                 # after restart
demo  /tmp/devweft-install-test-sadi/repo  main
```

Scratch home holds only `config/api-token`, `data/devweft.db`,
`logs/controller.jsonl`. Real user data mtimes are byte-identical to
the pre-test record (db `2026-12-10 14:35:39`, token
`2026-12-10 14:34:51`) — nothing overwrote the real install.

## 6. Result

| Check | Result |
| --- | --- |
| `npm ci` + `web:build` + `npm run sea` (Node 26) | PASS |
| Isolated install + `sha256sum -c` in install dir | PASS (`3ac5c1d9…`) |
| `version` / `--version` / `--json --version` (both orders) | PASS (after in-worktree fix in §2.1) |
| `help`, `--help`, `help serve`, bare `devweft` (exit 2) | PASS |
| `doctor --json` (`supported: true`, Tier 1) | PASS |
| `status`/`setup detect` with no controller → exit 4 | PASS |
| Installed `serve` (ephemeral loopback, `livedata.json`) | PASS |
| `status`, `project add/list`, `task plan/list/status` | PASS |
| `setup detect --refresh`, `setup plugins` (list only) | PASS |
| curl bootstrap 303 + `dw_session`; reuse → 401 | PASS |
| curl `GET /v1/version` (cookie & bearer) 200; no-auth 401 | PASS |
| curl `GET /` packaged SPA shell | 404 honest `not-found` (known scope, §4.1) |
| Stop own child only; restart persistence; real data untouched | PASS |

Open follow-ups (not blockers for this task): embed web assets in the
SEA binary so packaged `GET /` serves the UI; archive the
`ubuntu-packaged-install-cli-version-help` OpenSpec change after
review; code signing and any publishing remain owner-gated.
