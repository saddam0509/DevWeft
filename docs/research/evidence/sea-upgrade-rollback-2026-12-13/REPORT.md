# SEA upgrade + rollback — evidence (isolated install)

**Task:** Agent Manager `cc6a4602` (IMPL-SEA-UPGRADE-ROLLBACK). **Result: PASS** (upgrade in place preserving `DEVWEFT_HOME`, then rollback to binary A; serve + version proved at A, B, and rolled-back A).
**Date:** 2026-12-13 local. **Worker:** OpenCode (`omniroute/coding-free-fallback`).
**Release state:** unsigned local evidence only — **not** marked release-accepted, not published, not signed (code signing remains owner-held). No commit, no push. No M10-06 touched.

Skills applied: `graphify` — see §9.

## Baseline (verified before any work)

```text
$ git fetch origin && git reset --hard origin/docs/foundation
HEAD is now at 39c32a2 docs(evidence): MATRIX footnotes — git-remote partial; vault/browser packs cited
$ git rev-parse HEAD
39c32a2c664d69e31959d19c7379365f1b560ec9
$ git branch --show-current   # worktree branch created by Agent Manager
am/sea-upgrade-rollback
```

Protected paths/ports (checked before, during, after; never signalled, never written):

- `/tmp/devweft-sea-reinstall-sadi/` — untouched. Its binary still hashes to
  `e06b9c3382217c85a0389090207885cd40165f1a457b97b0b99b1aedfd6083f2`
  (mtime `2026-12-13 02:56:53`, 155698400 bytes) at the end of this run — unchanged.
- `:44851` (pid 465090) and `:4173` (pid 171391) stayed listening throughout;
  `curl http://127.0.0.1:4173/` returned `200` after every phase.
- All work used the fresh tree `/tmp/devweft-sea-upgrade-sadi/` and port **44861**
  (confirmed free before the A serve). Real user roots (`~/.local/share/devweft`,
  `~/.config/devweft`) were never used — every installed-binary run set
  `DEVWEFT_HOME=/tmp/devweft-sea-upgrade-sadi/home` (absolute, so `resolvePaths`
  in `packages/devweft/src/platform/roots.ts` puts `config/data/logs/cache` under it).

## 1. Build A (foundation, pristine) — Node 26

`scripts/sea.ts` requires Node 26+ for `--build-sea` (it refuses under the
default Node v24.21.0). The host's existing nvm v26.15.0 was prepended to PATH
for the build commands only; nothing was installed globally.

```text
$ export PATH="$HOME/.nvm/versions/node/v26.15.0/bin:$PATH"
$ node --version        # v26.15.0
$ npm --version         # 11.21.3
$ npm ci --ignore-scripts
$ npm run sea -- --out /tmp/opencode/sea-upgrade-work/outA
sea: built devweft (155698848 bytes, unsigned) with Node v26.15.0
sea: checksums in SHA256SUMS

$ cat /tmp/opencode/sea-upgrade-work/outA/SHA256SUMS
0e0baef68aaaffa826fd02ffaeb56fa1eb6e31a40218bc5db8964a6ab144c65c  devweft
$ sha256sum /tmp/opencode/sea-upgrade-work/outA/devweft
0e0baef68aaaffa826fd02ffaeb56fa1eb6e31a40218bc5db8964a6ab144c65c  (identical)
```

`npm run sea` builds the web UI first, embeds `packages/web/dist/*` plus
`THIRD-PARTY-NOTICES.md` (SEA config `assets`), bundles
`packages/devweft/src/main.ts`, generates the blob with
`node --experimental-sea-config`, and injects with `node --build-sea`
(step list in the header of `scripts/sea.ts`).

## 2. Fresh isolated install of A (bin + home)

```text
$ mkdir -p /tmp/devweft-sea-upgrade-sadi/{bin,home,repo,logs,versions}
$ cp outA/devweft /tmp/devweft-sea-upgrade-sadi/versions/devweft-A
$ cp outA/SHA256SUMS /tmp/devweft-sea-upgrade-sadi/versions/SHA256SUMS-A
$ cp outA/devweft /tmp/devweft-sea-upgrade-sadi/bin/devweft
$ cp outA/SHA256SUMS /tmp/devweft-sea-upgrade-sadi/bin/SHA256SUMS
$ chmod +x bin/devweft versions/devweft-A
$ (cd bin && sha256sum -c SHA256SUMS)        # devweft: OK
$ sha256sum bin/devweft versions/devweft-A
0e0baef68aaaffa826fd02ffaeb56fa1eb6e31a40218bc5db8964a6ab144c65c  (both, identical)
```

Scratch git repo `repo/` (`git init -b main`, one commit `62409296…`
"upgrade rollback scratch"). No `packages/web/dist` or `index.html` exists
anywhere under the install tree — the binary alone carries the UI.

```text
$ DEVWEFT_HOME=/tmp/devweft-sea-upgrade-sadi/home bin/devweft --version
devweft 0.1.0                                             exit:0
$ ... bin/devweft version
devweft 0.1.0                                             exit:0
$ ... bin/devweft --json --version
{"devweft":"0.1.0","api":"1.0.0"}                         exit:0
```

## 3. Phase A serve (port 44861) — seed data

```text
$ nohup bin/devweft serve --port 44861 >logs/serve-A.log 2>&1 &   # pid 474166
devweft serve: sandbox L1
devweft serve: browser checks unavailable (optional playwright not loadable here; …)
devweft serve listening on http://127.0.0.1:44861
$ cat home/data/livedata.json
{"port":44861,"pid":474166}
$ ss -ltnp | grep -E ':44861|:44851|:4173'
127.0.0.1:44861 pid=474166 (own child, loopback)
127.0.0.1:44851 pid=465090 (protected, untouched)
127.0.0.1:4173  pid=171391 (protected, untouched)

$ devweft status
controller: devweft 0.1.0 (api 1.0.0)
capabilities: tasks, events (SSE), config via devweft config        exit:0
$ devweft project add demo /tmp/devweft-sea-upgrade-sadi/repo
demo  /tmp/devweft-sea-upgrade-sadi/repo  main
onboard: devweft onboard --project demo skip|analyse|import|manual exit:0
$ devweft task plan --project demo --id t1 --objective "Add a greeting"
t1  draft  task/t1-t1  attempt 0                                     exit:0
$ devweft project list / task list --project demo / status --project demo
demo … main; t1 draft task/t1-t1 attempt 0; "project demo: 1 task(s) / draft: 1" exit:0

$ URL=$(devweft ui)          # len 71, http://127.0.0.1:44861/ui?t=…
$ curl -i -c logs/cookies-A.txt "$URL"
HTTP/1.1 303 See Other / set-cookie: dw_session=…; HttpOnly; SameSite=Strict
$ curl -b cookies-A.txt http://127.0.0.1:44861/          → 200, <title>DevWeft</title> (463 bytes)
$ curl -b cookies-A.txt …/v1/version                     → {"api":"1.0.0","devweft":"0.1.0"}
$ curl    (no credentials) …/v1/version                  → 401 {"error":{"code":"unauthenticated",…}}
$ curl -b cookies-A.txt "…/v1/tasks?project=demo"
{"tasks":[{"id":"t1","projectId":"demo","objective":"Add a greeting",…,
  "status":"draft","branch":"task/t1-t1","attempt":0,…}]}
```

Clean stop of **only** that child (`kill 474166`): process gone, port 44861
free, `:4173`/`:44851` still listening, `livedata.json` removed by the server.
Data snapshot after A (checkpointed, stopped server):

```text
$ sha256sum home/data/devweft.db home/config/api-token
f0b20c7ecced3ac9409d9ceaec02926bd35bab0672c67d76ef194dba4fb20f2d  devweft.db (268K)
fe7774c50d158dcd9c0936e2b9074d9c6190f7dba4962ea0f3d99336bef6c7b4  api-token
```

## 4. Build B (detectable marker) — then sources restored pristine

No version-bump mechanism exists in the SEA script, so B is a second build of
the same tree with the single version source temporarily changed, exactly as
the task allows ("copy a second build with a detectable marker via
about/version if available"). `VERSION`
(`packages/devweft/src/index.ts:2`) is the one version string everywhere
(CLI, `/v1/version`, MCP `serverInfo` — `packages/devweft/src/version.test.ts`),
and `packages/devweft/package.json` must agree with it. Both were set to
`0.1.0+sea-upgrade-b` for the B build only:

```diff
-export const VERSION = '0.1.0';
+export const VERSION = '0.1.0+sea-upgrade-b';
-  "version": "0.1.0",
+  "version": "0.1.0+sea-upgrade-b",
```

```text
$ npm run sea -- --out /tmp/opencode/sea-upgrade-work/outB
sea: built devweft (155698880 bytes, unsigned) with Node v26.15.0
$ cat outB/SHA256SUMS
2d1a3cff2e9dbba7f697275bf20503c3e5cd454b7d70c5b9abed13717d6363f3  devweft
$ outB/devweft --version
devweft 0.1.0+sea-upgrade-b                                 exit:0
$ outB/devweft --json --version
{"devweft":"0.1.0+sea-upgrade-b","api":"1.0.0"}             exit:0
```

Immediately after the B build succeeded, both files were restored byte-for-byte
from pre-edit copies (`git diff` empty, `VERSION = '0.1.0'` again) **before**
B was installed or used for rollback — the repository ships pristine; only the
B binary carries the marker. (B differs from A by 32 bytes, the marker length.)

## 5. Upgrade in place A → B (home preserved) — serve proved

```text
$ cp outB/devweft versions/devweft-B ; cp outB/SHA256SUMS versions/SHA256SUMS-B
$ cp outB/devweft bin/devweft ; cp outB/SHA256SUMS bin/SHA256SUMS   # home/ untouched
$ sha256sum bin/devweft versions/devweft-B versions/devweft-A
2d1a3cff…6363f3 (bin == B)
0e0baef6…4c65c  (A retained frozen in versions/)
$ (cd bin && sha256sum -c SHA256SUMS)     # devweft: OK
$ sha256sum home/data/devweft.db home/config/api-token
f0b20c7e…20f2d / fe7774c5…6bef6c7b4     # identical to post-A snapshot — upgrade did not touch home
$ bin/devweft --version                  # devweft 0.1.0+sea-upgrade-b

$ nohup bin/devweft serve --port 44861 >logs/serve-B.log 2>&1 &   # pid 476526
devweft serve listening on http://127.0.0.1:44861
$ cat home/data/livedata.json → {"port":44861,"pid":476526}
$ devweft status
controller: devweft 0.1.0+sea-upgrade-b (api 1.0.0)                   exit:0
$ devweft project list     → demo … main                              exit:0
$ devweft task list --project demo
t1  draft  task/t1-t1  attempt 0                                      exit:0
$ devweft status --project demo
controller: devweft 0.1.0+sea-upgrade-b (api 1.0.0)
project demo: 1 task(s) / draft: 1                                    exit:0
$ URL=$(devweft ui); curl -c cookies-B.txt "$URL"   → 303 + dw_session
$ curl -b cookies-B.txt …/  (GET /)                  → 200
$ curl -b cookies-B.txt …/v1/version
{"api":"1.0.0","devweft":"0.1.0+sea-upgrade-b"}
$ curl -b cookies-B.txt "…/v1/tasks?project=demo"
{…"id":"t1",…,"objective":"Add a greeting","status":"draft","branch":"task/t1-t1","attempt":0,…}
```

Seeded project/task `demo`/`t1` (created under A) are intact under B — same
`createdAt` (`1797109337350`), same branch/status. B stopped cleanly
(`kill 476526`, port free); `:4173`/`:44851` untouched.

## 6. Rollback B → A (home preserved) — version + serve proved again

```text
$ cp versions/devweft-A bin/devweft ; cp versions/SHA256SUMS-A bin/SHA256SUMS
$ sha256sum bin/devweft                    # 0e0baef6…4c65c  (== A)
$ (cd bin && sha256sum -c SHA256SUMS)      # devweft: OK
$ bin/devweft --version                    # devweft 0.1.0              exit:0
$ bin/devweft --json --version             # {"devweft":"0.1.0","api":"1.0.0"}  exit:0

$ nohup bin/devweft serve --port 44861 >logs/serve-A-rollback.log 2>&1 &  # pid 477132
devweft serve listening on http://127.0.0.1:44861
$ cat home/data/livedata.json → {"port":44861,"pid":477132}
$ devweft status
controller: devweft 0.1.0 (api 1.0.0)                                  exit:0
$ devweft project list     → demo … main                               exit:0
$ devweft task list --project demo
t1  draft  task/t1-t1  attempt 0                                       exit:0
$ devweft status --project demo
controller: devweft 0.1.0 (api 1.0.0) / project demo: 1 task(s) / draft: 1
$ URL=$(devweft ui); curl -c cookies-A2.txt "$URL"  → 303 + dw_session
$ curl -b cookies-A2.txt …/                          → 200
$ curl -b cookies-A2.txt …/v1/version → {"api":"1.0.0","devweft":"0.1.0"}
$ curl -b cookies-A2.txt "…/v1/tasks?project=demo" → t1 intact (same createdAt)
```

Rollback serve stopped cleanly (`kill 477132`, gone; 44861 free).
Final checks:

```text
$ DEVWEFT_HOME=…/home bin/devweft doctor --json
{"supported":true,"paths":{config/data/logs/cache under
 /tmp/devweft-sea-upgrade-sadi/home},…,"platformTier":"Tier 1",…}   exit:0
$ curl http://127.0.0.1:4173/    → 200   (protected preview never disrupted)
```

## 7. Artefact inventory (left in place, stopped)

| Artefact | Size | SHA-256 |
| --- | --- | --- |
| A binary (`versions/devweft-A`, = `bin/devweft` after rollback) | 155698848 | `0e0baef68aaaffa826fd02ffaeb56fa1eb6e31a40218bc5db8964a6ab144c65c` |
| B binary (`versions/devweft-B`) | 155698880 | `2d1a3cff2e9dbba7f697275bf20503c3e5cd454b7d70c5b9abed13717d6363f3` |

- Install tree: `/tmp/devweft-sea-upgrade-sadi/{bin,home,repo,logs,versions}`;
  currently holds rollback-A in `bin/` (`sha256sum -c` → `devweft: OK`),
  both binaries frozen in `versions/` with their `SHA256SUMS-A/-B`,
  seeded `home/` (`config/api-token`, `data/devweft.db`), scratch `repo/`,
  and per-phase `logs/serve-{A,B,A-rollback}.log` + cookie jars.
- Home `api-token` hash never changed across A→B→A
  (`fe7774c5…6bef6c7b4`); `devweft.db` was rewritten by each serve run
  (WAL checkpoint on clean stop) but the seeded rows (`demo`, `t1`) survived
  both switches — proved by `project list` / `task list` / `/v1/tasks` at
  every phase.
- **Stopped state:** no `serve` from this install is running (pids
  474166/476526/477132 all killed and verified gone; 44861 free).
  Restart if wanted:
  `DEVWEFT_HOME=/tmp/devweft-sea-upgrade-sadi/home /tmp/devweft-sea-upgrade-sadi/bin/devweft serve --port 44861`.
- Build outputs kept at `/tmp/opencode/sea-upgrade-work/{outA,outB}/`
  (binary + `devweft.mjs` + `sea-config.json` + `SHA256SUMS` each).
  `dist/`/`node_modules/` in the worktree are gitignored build residue.
- Protected tree `/tmp/devweft-sea-reinstall-sadi/` and ports
  `:44851`/`:4173`: untouched (see Baseline). No sudo, no publishing,
  no tagging, no signing.

## 8. Result matrix

| Check | Result |
| --- | --- |
| Base `39c32a2…` on `origin/docs/foundation` (fetch + reset --hard) | PASS |
| Build A via `npm run sea` (Node v26.15.0), `sha256sum -c` in `bin/` | PASS (`0e0baef6…`, 155698848 B) |
| Fresh isolated install tree (bin + home) under `/tmp/devweft-sea-upgrade-sadi/` | PASS |
| A: `--version`/`version`/`--json --version` = `0.1.0` | PASS |
| A serve on free loopback 44861; status/project/task seed; `GET /` 200; `/v1/version`; unauth 401 | PASS |
| Build B (temporary `0.1.0+sea-upgrade-b` marker), then sources restored pristine (`git diff` empty) | PASS (`2d1a3cff…`, 155698880 B) |
| Upgrade in place (replace `bin/devweft` only; home hashes unchanged); B serve 44861; seeded `demo`/`t1` intact; `GET /` 200; `/v1/version` shows B | PASS |
| Rollback in place to A (`sha256sum -c` OK); A serve 44861; version back to `0.1.0`; seeded data intact; `GET /` 200 | PASS |
| `doctor --json` after rollback (scratch-home paths, Tier 1) | PASS |
| Protected `/tmp/devweft-sea-reinstall-sadi/`, `:44851`, `:4173` untouched (4173 = 200 throughout) | PASS |
| No commit/push; no release-accepted marking; no M10-06 | PASS |

No product defect was found; no product code is changed by this task
(the B marker was build-time only and fully reverted). This evidence is
research/evidence only (exempt from OpenSpec per ADR-036).

## 9. Skills applied

- `graphify` — ran before first source read: `graphify query "SEA single
  executable build serve version"` (located `scripts/sea.ts:buildSea()`,
  `VERSION` in `packages/devweft/src/index.ts`, `serve` wiring) and
  `graphify explain "VERSION"` (8 inbound importers: CLI/API/MCP/`version.test.ts`),
  which grounded the B-marker choice (single version source) and the
  serve/`DEVWEFT_HOME` entry points. Graph-verified against source lines
  before each use.
