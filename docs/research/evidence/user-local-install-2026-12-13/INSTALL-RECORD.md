# Install record: user-local DevWeft review prefix

Date: 2026-12-13. Worker session: `impl-r-k01-install` (task 96324a9d,
IMPL R-K01, MASTER-PROGRAMME workstream K / MM-17).
Base commit: `f9afcdf` on `docs/foundation` (verified — worktree HEAD
matches). Worktree: `/home/sadi/Projects/DevWeft-worktrees/r-k01-user-local-install`
on branch `task/r-k01-user-local-install`.

This record proves a reproducible **user-local** install on this Ubuntu
machine into a dedicated side-by-side prefix per the task constraints:
`~/.local/opt/devweft-review` (never `/tmp`, never run from the source
tree, no existing owner tool overwritten — verified: no
`~/.local/bin/devweft`, no `~/.local/opt/devweft` or `devweft-review`
existed before this task). No commit, push, publish, or global config
edit was made. Nothing was written to the real user data roots
(`~/.local/share/devweft`, `~/.config/devweft`); all runtime state went
under the prefix's `devweft-home/`. No secrets are printed in this file.

Skills applied: `graphify` (three starting queries run before file
reads), `~/.agents/skills/shipping-and-launch`,
`~/.agents/skills/documentation-and-adrs` (this record);
`ci-cd-and-automation`, `debugging-and-error-recovery` — see the finish
report for one-line evidence each.

## 1. Layout of the install prefix

```text
~/.local/opt/devweft-review/
  bin/devweft                 # SEA single-executable (primary install)
  release/
    devweft-0.1.0.tgz         # npm tarball of packages/devweft
    sbom.cdx.json             # CycloneDX SBOM (release gate)
    SHA256SUMS                # checksums for both files above
  npm-prefix/                 # side-by-side npm install (see §4.1 warning)
    package.json  package-lock.json  node_modules/
  website/dist/               # marketing website build (static preview)
  devweft-home/               # DEVWEFT_HOME for all runs below (0700)
    config/api-token          # loopback bearer token (0600, not printed)
    data/devweft.db           # SQLite store (WAL sidecars while running)
    data/livedata.json        # {"port":42957,"pid":…} while running
    data/ui-url.txt           # one-time UI bootstrap URL (0600)
    logs/  cache/
  disposable-repo/            # throwaway git repo for project registration
  serve.log                   # serve stdout of the verification run
```

Versions: `devweft` 0.1.0 (`VERSION` in `packages/devweft/src/index.ts`),
api 1.0.0, Node v26.15.0 for the SEA build, Node v24.21.0 default on PATH.

## 2. Exact build + install commands (reproducible)

All from the worktree at base `f9afcdf`; Node 26 (nvm
v26.15.0) is required for the SEA build (`node --build-sea`), Node
24.21.0 remains the minimum for the npm package. The default `node` on
PATH is v24.21.0 and cannot build the SEA — prepend the v26.15.0 bin dir
as shown. Nothing was installed system-wide.

```sh
export PATH="$HOME/.nvm/versions/node/v26.15.0/bin:$PATH"
cd /home/sadi/Projects/DevWeft-worktrees/r-k01-user-local-install
npm ci                                        # 85 packages, 0 vulns
npm run web:build                             # packages/web -> packages/web/dist
npm run website:build                         # packages/website -> packages/website/dist
npm run sea                                   # -> dist/devweft (unsigned SEA) + dist/SHA256SUMS
node scripts/release.ts build "$HOME/.local/opt/devweft-review/release"
                                              # -> devweft-0.1.0.tgz + sbom.cdx.json + SHA256SUMS
mkdir -p ~/.local/opt/devweft-review/{bin,website/dist}
cp dist/devweft ~/.local/opt/devweft-review/bin/devweft
chmod +x ~/.local/opt/devweft-review/bin/devweft
cp -r packages/website/dist/. ~/.local/opt/devweft-review/website/dist/
npm install --prefix ~/.local/opt/devweft-review/npm-prefix \
  ~/.local/opt/devweft-review/release/devweft-0.1.0.tgz
```

`npm run sea` builds the web UI itself (step 0 of `scripts/sea.ts`) and
embeds every `packages/web/dist` file into the binary via the sea-config
`assets` dictionary; the packaged `GET /` therefore serves the SPA from
the binary alone with no `packages/web/dist` beside it (verified in §5).
SHA-256 of the installed SEA binary:
`f73b90a29034a7bce4ff694fa5dcf3b2eb104f0ac227d8efa0894b43cc41aa03`.
`release/SHA256SUMS`:

```text
38392573c61d2a8fa4ab88755f6a0f98014e1edb767c0c5b8bf2fa28bd098bae  devweft-0.1.0.tgz
3f85be3a23d199f73e1e38579c92616597f0bcbd8aae81dc5cfe551645115ee1  sbom.cdx.json
```

## 3. CLI (installed binary)

Every command below ran the installed SEA binary by absolute path with
`DEVWEFT_HOME=~/.local/opt/devweft-review/devweft-home` exported:

```text
$ ~/.local/opt/devweft-review/bin/devweft version --json
{"devweft":"0.1.0","api":"1.0.0"}                              exit:0 PASS
$ ~/.local/opt/devweft-review/bin/devweft doctor --json
{"supported":true,"paths":{… under ~/.local/opt/devweft-review/devweft-home …},
 "platformTier":"Tier 1","sandboxLevels":[L0,L1,L2 available],
 "outboundDestinations":[], …}                                exit:0 PASS
$ ~/.local/opt/devweft-review/bin/devweft status               (no server)
controller unreachable …                                      exit:$4 expected PASS (loopback client exits 4 — cli/index.ts EXIT_TABLE; verified usage error exit 2 for `tasks` without --project)
```

Join-the-review notes: the binary is self-contained (no `node_modules`,
no separate Node). To put it on PATH for review shells only, add
`~/.local/opt/devweft-review/bin` to `PATH` in a shell profile — the
install deliberately does **not** create `~/.local/bin/devweft` (no
owner tool overwrite; see §7 rollback). Exit codes are documented in
`devweft help` (0 ok, 1 failure, 2 usage, 3 not admitted, 4 unreachable).

## 4. Controller (`serve`) + loopback API

```text
$ DEVWEFT_HOME=~/.local/opt/devweft-review/devweft-home \
  ~/.local/opt/devweft-review/bin/devweft serve \
  > ~/.local/opt/devweft-review/serve.log 2>&1 &
devweft serve: sandbox L1
devweft serve: browser checks unavailable (optional playwright not
  loadable here; supported source/npm mode: npm install
  --save-optional --save-exact playwright@1.65.2 &&
  npx playwright install chromium)
devweft serve listening on http://127.0.0.1:42957
```

The serve bound an **ephemeral loopback port 42957** (written to
`devweft-home/data/livedata.json` as `{"port":42957,"pid":1677097}`);
no flag was needed, and no other listening process was touched. Browser
checks are honestly reported unavailable in the packaged SEA (the
optional Playwright package externalises; the log line names the
supported source/npm mode) — a known gap, not a silent failure (§6).

With the controller running:

```text
$ devweft status --json        → {"api":"1.0.0","devweft":"0.1.0"}   exit:0 PASS
$ devweft project list --json (empty)                                 exit:0 PASS
$ devweft logs                 → "sandbox level selected" /
                                  "controller started"               exit:0 PASS
$ devweft project add disposable ~/.local/opt/devweft-review/disposable-repo
  disposable  /home/sadi/.local/opt/devweft-review/disposable-repo  main
  onboard: devweft onboard --project disposable skip|analyse|import|manual
                                                                      exit:0 PASS
$ devweft project list --json
  {"id":"disposable","repositoryPath":"…/disposable-repo","targetBranch":"main",…}
$ devweft status --project disposable --json
  {"api":"1.0.0","devweft":"0.1.0","project":"disposable",
   "tasks":{"total":0,"byStatus":{}},"blockedAmbiguous":[]}          exit:0 PASS
$ devweft tasks --project disposable --json   → (empty list)          exit:0 PASS
```

Disposable repo: `git init -b main`, one commit `10792e0 init`
(one-line README `README.md`), made only for the registration probe.

Loopback API admission (the `/v1` surface requires the bearer token from
`devweft-home/config/api-token`, mode 0600 — content never printed):

```text
$ curl -s http://127.0.0.1:42957/v1/version
{"error":{"code":"unauthenticated","message":"missing or invalid credentials"}}
$ curl -s -H "Authorization: Bearer <token>" http://127.0.0.1:42957/v1/version
{"api":"1.0.0","devweft":"0.1.0"}                                     PASS
```

### 4.1 npm-prefix install caveat (known gap)

`npm-prefix/node_modules/.bin/devweft` could **not** be executed: Node
refuses to strip types for files under `node_modules`
(`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` for
`…/npm-prefix/node_modules/devweft/src/main.ts`, on both Node
v24.21.0 and v26.15.0). The tarball ships the TypeScript source (`files:
["src", …]` + `bin` → `src/main.ts`) and relies on type-stripping, which
Node disallows inside `node_modules`. **The SEA binary in `bin/` is the
working install; do not rely on the npm-prefix entry point.** This is a
packaging gap to fix in the programme (a compiled/built bin or a
different ship shape), not an install-step error — recorded here so the
reviewer does not mistake the prefix for a broken `npm install`. The
tarball itself is intact (SHA above) and was installed cleanly
(43 packages).

## 5. Web UI (loopback) and TUI

Web UI is served by the controller at `http://127.0.0.1:42957/` behind
admission. The one-time bootstrap token is single-use: `devweft ui`
mints a fresh token (written to `data/ui-url.txt`, mode 0600); a spent
token answers a small HTML guidance page (`401`, "This DevWeft UI link
has expired… Run `devweft ui`…"). The verification flow was:

```text
$ POST /v1/ui/bootstrap (Bearer) → {"url":"http://127.0.0.1:42957/ui?t=…"}
$ GET  that URL (curl -c cookies.txt)
  → 303 See Other, location: /, set-cookie dw_session=…; HttpOnly; SameSite=Strict; Path=/
$ GET / (cookie)   → 200, <!doctype html> … <title>DevWeft</title>
                     <script type="module" src="/assets/index-Yb35KfgA.js">
                     <link rel="stylesheet" href="/assets/index-CYkV9oyG.css">
$ GET / (no credentials) → 401 {"error":{"code":"unauthenticated",…}}
```

So the packaged SPA is served from the binary alone (no `packages/web/dist`
beside the executable) and admission works with both the session cookie
and the `Authorization: Bearer` token. (In this run the first
`devweft ui` links were consumed by earlier probes, so the bootstrap
mint — the same code path `devweft ui` delegates to — was used to obtain
the live link; the flow above is the documented one-time bootstrap.)

TUI (non-TTY degraded mode is the correct headless behaviour):

```text
$ devweft tui --project disposable     (controller running)
queue-reconciled 1 {"classification":"complete","taskIds":[],…}
                                                            exit:0 PASS (bounded lines replay)
```

## 6. Website preview

The marketing website build was copied to
`~/.local/opt/devweft-review/website/dist/` (`index.html`, `assets/`
with `index-B5e8ASWp.css` + `index-p1oFk5ma.js`, `brand/`, `product/`
from the build) and is servable as static files from that directory.
Separately, a preview was already listening on this machine at
`http://127.0.0.1:4173/` (node process, untouched by this task):

```text
$ curl -s http://127.0.0.1:4173/ | head -c 600
<!doctype html><html …><meta name="description"
  content="DevWeft — a local-first, open-source platform …" …
$ curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:4173/
200                                                        PASS
```

Review path: open `http://127.0.0.1:4173/` for the already-running
preview, or serve `~/.local/opt/devweft-review/website/dist/` with any
static server (e.g. `python3 -m http.server --directory
~/.local/opt/devweft-review/website/dist <port>`) for the copy built by
this task. The 4173 listener was never signalled.

## 7. Pass/fail per surface

| Surface | Result | Evidence |
| --- | --- | --- |
| SEA build (`npm run sea`, Node v26.15.0) | PASS | `sea: built devweft (155683792 bytes, unsigned)`, `SHA256SUMS` written |
| Release tarball + SBOM (`scripts/release.ts build`) | PASS | `devweft-0.1.0.tgz` (sha `38392573…`), `sbom.cdx.json` (sha `3f85be3a…`) |
| CLI `version --json` (installed binary) | PASS | `{"devweft":"0.1.0","api":"1.0.0"}` |
| CLI `doctor --json` (installed binary) | PASS | `supported:true`, Tier 1, L0/L1/L2, paths under prefix home |
| CLI `status` vs live controller | PASS | JSON version object; `--project disposable` task counts |
| CLI `project add/list`, `tasks`, `logs` | PASS | disposable repo registered; empty task list; controller log lines |
| Controller `serve` (loopback) | PASS | `devweft serve listening on http://127.0.0.1:42957`, `livedata.json` pid/port |
| Loopback API `/v1/version` | PASS | 401 no-auth (envelope), 200 with Bearer token |
| Web UI loopback (`/ui?t=` → `/`) | PASS | 303 + `dw_session` cookie, `GET /` 200 `<title>DevWeft</title>`; 401 no-auth |
| TUI (`tui --project disposable`, headless) | PASS | bounded replay line `queue-reconciled 1 …`, exit 0 |
| Website preview (`http://127.0.0.1:4173/`) | PASS | HTTP 200, DevWeft meta description |
| Website dist in prefix | PASS (static copy) | `website/dist/{index.html,assets/,brand/,product/}` |
| npm-prefix `devweft` entry point | FAIL (gap, §4.1) | `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING` under `node_modules` — use the SEA binary |
| Browser checks in packaged SEA | UNAVAILABLE (honest) | serve log names the supported source/npm mode; adapter reports it, never silent |

## 8. Known gaps

1. **npm tarball bin does not run from `node_modules`** (§4.1): type
   stripping is refused there. The SEA binary is the supported local
   install; the npm package needs a compiled bin shape before it can be
   the primary path. (Tarball integrity itself is fine.)
2. **Browser checks unavailable in the SEA** (§4): the optional
   Playwright adapter externalises from the single executable; `serve`
   reports the supported source/npm mode. Packaged browser support is a
   separately approved path (see `docs/operations/SEA-PACKAGING.md`).
3. **Unsigned SEA**: code signing is owner-held (OA-9); verify against
   `SHA256SUMS` (binary sha in §2). Nothing was tagged/published/uploaded.
4. First `devweft ui` one-time links in this run were consumed by probes
   (§5); mint a fresh one with `devweft ui` before each browser open.

## 9. Upgrade / rollback notes

- **Upgrade:** rebuild from a newer base
  (`npm ci`, `npm run web:build`, `npm run sea`, release build to a new
  dir), then replace `bin/devweft` with the new binary
  (`cp dist/devweft ~/.local/opt/devweft-review/bin/devweft`) and
  restart `serve`. `DEVWEFT_HOME` state (store schema) migrates forward-
  only via the store's numbered migrations; keep a copy of
  `devweft-home/` before upgrading across a schema change.
- **Rollback:** the previous binary is the only file to restore: save a
  copy before replacing (`cp bin/devweft bin/devweft.<version>.bak`),
  or simply keep the old `devweft-*.tgz` in `release/` and re-pack.
  State rollback is by restoring the copied `devweft-home/`
  (`config/` + `data/`; the SQLite WAL sidecars are checkpointed on
  clean shutdown — stop `serve` before copying).
- **Uninstall:** delete `~/.local/opt/devweft-review/` entirely; nothing
  outside it was created (no `~/.local/bin/devweft`, no system paths).
  **Do not** delete or overwrite any other `devweft` install without
  asking the architect first (task constraint).
- **Review shells:** add `~/.local/opt/devweft-review/bin` to `PATH`
  only where you want the review binary (`export PATH="$HOME/.local/opt/devweft-review/bin:$PATH"`).

## 10. Stop state

The verification `serve` (pid 1677097, port 42957) was stopped cleanly
after the checks (SIGTERM by pid; nothing else signalled) and the store
checkpointed. The install is left in place for review, **not running**.
To review interactively:

```sh
export DEVWEFT_HOME=~/.local/opt/devweft-review/devweft-home
~/.local/opt/devweft-review/bin/devweft serve &   # loopback, ephemeral port in data/livedata.json
~/.local/opt/devweft-review/bin/devweft ui        # fresh one-time web UI URL
~/.local/opt/devweft-review/bin/devweft tui --project disposable
```

## 8. Reinstall from the integrated baseline (R-K02, 2026-12-13)

Rebuilt by the lead architect from `docs/foundation` at `807f3f0`, which includes R-G01 brand tokens, R-I01 TUI Mission Control, R-H01 Web UI Control Center, M10-06, R-M02/R-M03/R-M04 security fixes and website slices 1–2. It used the same commands as §2, run in the main checkout with Node v26.15.0:
`npm run website:build && npm run sea`.

- New SEA: `8057345cfac06992613d870498d5067147c900083ef81ee5666e210883f7595a` (155721552 bytes, unsigned).
- The new binary was smoke-tested by absolute path (`version --json`, `doctor --json` → `supported: true`) before the swap.
- The swap was atomic: copy to `bin/devweft.new`, then rename over `bin/devweft`. The previous binary is kept as `bin/devweft.f9afcdf` (`f73b90a2…`), and the previous website build as `website/dist.f9afcdf`.
- Rollback: `mv ~/.local/opt/devweft-review/bin/devweft.f9afcdf ~/.local/opt/devweft-review/bin/devweft`.
- Owner instances were restarted on the new binary:
  - `devweft serve` in terminal `devweft-demo-serve` now listens on `127.0.0.1:35169` (loopback only).
  - `devweft tui` in `devweft-demo-tui` renders the Mission Control header, machine pane and two-row key bar.
- Web UI check (Playwright, loopback, one-time `devweft ui` link): grouped sidebar and flat light surfaces render. On this empty home the four tiles read "— unknown", which is correct because no task data exists. A second page load with the same link shows "This DevWeft UI link has expired", which is the expected single-use behaviour.
- Not rerun here: the npm-prefix side install (§4.1 caveat unchanged). That is R-L02 (full hands-on E2E on this install).

### 8.1 Security review follow-up on the prefix (R-M01 F-02, F-04)

Applied by the lead architect on 2026-12-13 after the reinstall:

- **F-02:** the prefix root, `release/`, `npm-prefix/`, `website/` and `disposable-repo/` were changed `775` → `750`, `bin/` → `700` and `serve.log` `664` → `640`. The R-L02 scratch folders (`devweft-home-rl02*`, `rl02-disposable`) were already `700` or worker-owned and were left alone.
  - Recommended install step: `chmod 750 <prefix> && chmod 700 <prefix>/bin`.
- **F-04:** the build's own `dist/SHA256SUMS` is copied to `bin/SHA256SUMS` (`0600`). `cd ~/.local/opt/devweft-review/bin && sha256sum -c SHA256SUMS` prints `devweft: OK` for `8057345c…`.
  - Recommended install step: copy `dist/SHA256SUMS` beside the binary on every (re)install.
- **F-03** (log files `664`) is fixed in code by R-M05 (`8ad0822`). It takes effect in this prefix at the next rebuild. Log files that already exist keep their mode until rotation.

## 9. Second reinstall (R-K03, 2026-12-13)

Rebuilt from `908568d`, which adds R-M05 (log files created `0600`), R-J02 (phone gutter, refreshed product screenshots) and R-H02 (docs). Same commands as §8.

- New SEA: `f76683a56ddb0452b04a208d942504fc4e80c097f1e083917b16ae4d804ee0b5`. `bin/SHA256SUMS` was updated and `sha256sum -c` prints `devweft: OK`.
- Previous builds are kept for rollback: `bin/devweft.8057345c` (R-K02) and `bin/devweft.f9afcdf` (R-K01). The website builds are kept likewise as `website/dist.8057345c` and `website/dist.f9afcdf`.
- Owner instances were restarted:
  - `devweft serve` now listens on **`127.0.0.1:42825`** (loopback only per `ss`; unauthenticated `/v1/version` returns 401).
  - The TUI was restarted.

## 10. R-K04 reinstall (R-C01 + R-M06 fixes)

- **Built from:** `041a7d0` (Node v26.15.0 SEA). SHA-256 `7fa30f08e73e32de4191e09ae2f593894c653bdafcaccf7e7ebe6c9b9801736d`; `bin/SHA256SUMS` refreshed; `sha256sum -c` OK; mode 0700.
- **Rollback copy:** the previous R-K03 binary is kept as `bin/devweft.f76683a5`.
- **Serve:** restarted in terminal `devweft-demo-serve`; it now listens on `http://127.0.0.1:38713`. The TUI (`devweft-demo-tui`) reconnected without a restart. `devweft status` reports controller 0.1.0, API 1.0.0.
- **Not rebuilt:** the website preview build the owner is reviewing (http://127.0.0.1:4173/).

## 11. R-K05 reinstall (R-L03 toolchain folders, R-L04 worker git identity)

- **Built from:** `ef04f96`. SHA-256 `95c07baa5b4937a1df0bfda967982ddf0a90a830581724ef993b0c72c9a2b291`; `sha256sum -c` OK; mode 0700.
- **Rollback copy:** the previous R-K04 binary is kept as `bin/devweft.041a7d0`.
- **Serve:** restarted in `devweft-demo-serve`; it now listens on `http://127.0.0.1:44299`.
- **Settings left alone:** `sandboxToolchainPaths` is not set on the owner's install, because exposing folders is the owner's choice. `devweft doctor` shows the suggested command.

## 12. R-K06 reinstall (R-C02 task contract in the prompt)

- **Built from:** `100e989`. SHA-256 `db92ee81419368512197f6284049a7e45516690593ffa1b1cf503582f2b1d8be`; `sha256sum -c` OK.
- **Rollback copy:** `bin/devweft.312cfc1`.
- **Serve:** restarted in `devweft-demo-serve`; it now listens on `http://127.0.0.1:36443`.

## 13. R-K07 reinstall (R-H03 Overview on the brand guide, dark by default)

- **Why:** the owner reported that the Web UI still looked like the previous design. The theme
  followed the OS light preference, and the Overview lacked the guide's flow and inspector.
- **Built from:** the R-H03 commit (merged in `688ed6c`'s parent merge). SHA-256 `4f7ed0668758d8324bc2851a169afd73b562b1d392137e691906cbfe15b48b4c`.
- **Rollback copy:** `bin/devweft.5ed8940`.
- **Serve:** restarted detached from `bin/` (log `serve.log`); it now listens on
  `http://127.0.0.1:46271`. The TUI terminal from R-K06 points at the old port and needs a restart.

## 14. R-K08 reinstall (R-H04 architect panel, R-H05 Tasks table)

- **Built from:** `648313c`. SHA-256 `c84b99f656fbc9b3637e55d141d4850d43e745d059eaa77bceabf8b751444b20`.
- **Rollback copy:** `bin/devweft.688ed6c`.
- **Serve:** restarted detached from `bin/`; it now listens on `http://127.0.0.1:36811`.

## 15. R-K09 reinstall (R-H06 Projects/Agents, R-I02 readable TUI, R-H07 review fixes)

- **Built from:** `11f756f`. SHA-256 `95365b74344d28a80e1f4e0fd264da33a00c68a64fd11e0f70da8c46b2b2ba98`.
- **Rollback copy:** `bin/devweft.648313c`.
- **Serve:** restarted detached from `bin/`; it now listens on `http://127.0.0.1:46619`.

## 16. R-K10 reinstall (R-I03 TUI live dashboard, R-H08 Overview workstream, R-H09 log paths)

- **Built from:** `78c391a`. SHA-256 `f6e3fa30f5b634c975694054829f363e0749762466eaf4e7d85a3151b6c6755e`.
- **Rollback copy:** `bin/devweft.11f756f`.
- **Serve:** restarted detached from `bin/`; it now listens on `http://127.0.0.1:37465`.

## 17. R-K11 reinstall (R-H10 review workspace, R-J03 website hero)

- **Built from:** `79ff009`. SHA-256 `0759929cc7661095a45857b71cf73e9cc1745134484023c84c04d2fe2b4c5db0`.
- **Rollback copy:** `bin/devweft.78c391a`.
- **Serve:** restarted detached from `bin/`; it now listens on `http://127.0.0.1:41063`.
- **Website preview:** the `:4173` preview's `dist` was rebuilt in place from `1d9d242` (hero and new screenshots). It is not published.

## 18. R-K13 reinstall (R-H11 worker state history)

- **Built from:** `6ef6deb`. SHA-256 `9e056705c65bfd23dcfa667a01dbe9c624faa6963556931010e309c3d0ec2cc2`.
- **Rollback copy:** `bin/devweft.79ff009`.
- **Serve:** restarted detached; it now listens on `http://127.0.0.1:37779`.

## 19. R-K14 reinstall (R-H12, R-I04, R-H13)

- **Built from:** `4f7e626`. SHA-256 `8583c33466b23fcf352b22e93c9b547108e8bd77a04fcbb9a2ae1842a3e193f1`.
- **Rollback copy:** `bin/devweft.6ef6deb`.
- **Serve:** restarted detached; it now listens on `http://127.0.0.1:34271`.
- **Test-home note:** the steering check left two benign operator-note events on `par-div` in the `devweft-home-real2` test home ("cover divide(0, 5)…", "keep the existing tests unchanged"). Both are still pending delivery.

## 20. R-K17 reinstall (R-I05, R-H14, R-H15)

- **Built from:** `c2d6120`. SHA-256 `0db1ded7aabb3da72cd45e8641e635b569e45e0e73671b29b0807862bfc6a958`.
- **Rollback copy:** `bin/devweft.4f7e626`.
- **Serve:** restarted detached; it now listens on `http://127.0.0.1:40847`.

## 21. R-K18 reinstall (R-H16 shell, R-H17 Overview to the guide mock)

- **Why:** the owner rejected the Web UI as not matching `brand-guide.html`.
- **Built from:** the R-H17 merge (pushed as `35019d5`). SHA-256 `ac3dbb1c5aa2b54ab5a39369f395ab5432e96f3fcea069e4f84b61aa3534913b`.
- **Rollback copy:** `bin/devweft.c2d6120`.
- **Serve:** restarted detached; it now listens on `http://127.0.0.1:45695`.
- **Comparison:** a side-by-side with the guide mock was reviewed by the architect.

## 22. R-K19 reinstall (R-H18 + R-H19: every page in the guide's language)

- **Built from:** `docs/foundation` after the R-H18/R-H19 merges and the class-collision fix. SHA-256 `0f418825c716ae628f887cbc72995759857e7018de23689cd0558d8790703fc3`.
- **Rollback copy:** `bin/devweft.35019d5`.
- **Serve:** restarted detached; it now listens on `http://127.0.0.1:37903`.
- **Screenshot review:**
  - The architect checked every area and tab after the merge.
  - It found one regression: the two waves shared the `.gp-table` and `.gp-empty` class names, which broke the Projects, Setup, Settings and Roles tables.
  - The fix renamed R-H19's copies to `gb-table` and `gb-empty`; the pages were captured again afterwards.
