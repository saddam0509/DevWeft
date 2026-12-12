# IMPL-SEA-MOBILE-REBUILD — SEA rebuilt from foundation + reinstalled with phone bottom-bar clearance

**Task:** Agent Manager `ecb2e22b` (IMPL-SEA-MOBILE-REBUILD) · **State: PASS (packaging/reinstall evidence).**
**Date:** 2026-12-13 local. **Worker model:** omniroute/coding-free-fallback.
**Skills applied:** graphify (loaded; `graphify query "SEA build sea.ts devweft ui serve Settings bottom bar clearance"` before source reads — located `bottom-bar.ts`, `settings-view.tsx`, `shell.tsx`, `BOTTOM_BAR_*`). No other skill loaded; none needed (packaging/reinstall evidence; the CSS change is already archived in OpenSpec).
**No publish, no M10-06, no OmniRoute changes, no commit/push.** Evidence is left here for the architect.

## Verdict

SEA rebuilt from `origin/docs/foundation` (8e56bc5, which includes the 7dc7699 phone bottom-bar clearance), the binary **alone** replaced at `/tmp/devweft-sea-reinstall-sadi/bin/devweft`, the existing home preserved untouched, and serve restarted on **127.0.0.1:44851**. All three required proofs pass:

1. Unauthenticated `GET /` → **401** (`unauthenticated` envelope).
2. `devweft ui` bootstrap mints a fresh one-time URL from the new binary against the preserved home; Playwright follows it to a `dw_session` cookie and the DevWeft landing.
3. **390×844 Settings clearance (Playwright headless, real clicks via the phone More sheet):**
   - CSS reservation live: `:root` `scroll-padding-bottom = 96px`, `.shell-main` `padding-bottom = 96px` (72px bar + 24px `--space-3`; bar itself measures 61px, top=783.02).
   - At maximum scroll the last Settings line (the ADR-028 read-only note) sits **158px above the bar top** — fully clear.
   - `scrollIntoView({block:'end'})` on the last line stops it **35px above the bar top** — the original defect path (61px *under* the bar pre-fix) is fixed. These numbers exactly reproduce the archived task's live check.

Harness: **7/7 checks PASS, exit 0, zero failed requests, zero console errors.**

## Baseline (verified)

```text
$ git fetch origin && git reset --hard origin/docs/foundation
HEAD is now at 8e56bc5 docs(evidence): provider bad-cred refusal matrix (17/17)
$ git rev-parse HEAD
8e56bc56ed17f58c61133648ed66a9b8704057e5
$ git show 7dc7699 --stat   # clearance fix present:
    packages/web/src/styles.css  (phone media query: .shell-main padding + :root scroll-padding)
    packages/web/test/ui-premium.test.ts  (regression test)
    openspec/changes/archive/2026-12-13-mobile-settings-bottom-clearance/  (archived)
$ grep -n "scroll-padding" packages/web/src/styles.css
1627:    scroll-padding-bottom: calc(72px + env(safe-area-inset-bottom, 0px) + var(--space-3));
```

Objective mechanism (archived change): the 72px reservation on the `.app-shell` grid container gains no document scroll room for short content (`min-height:100vh`), so scroll-into-view/focus targets landed under the fixed bar. The fix reserves the clearance on the scrollable `.shell-main` itself and sets `:root` `scroll-padding-bottom` to the same value.

## 1. Build (Node 26, no installs)

Default PATH node is v24.21.0 (cannot `--build-sea`); Node v26.15.0 from `~/.nvm` was prepended for the build only. No system package installed; no global change. Dependencies were provided by symlinking the existing website-qa-defects worktree's identical tree (vite 8.4.2, react 19.3.1, playwright 1.65.2 — all versions match this repo's lockfile/pinned manifests); the symlink was removed afterwards and is not part of the deliverable.

```text
$ export PATH="$HOME/.nvm/versions/node/v26.15.0/bin:$PATH"; node --version   # v26.15.0
$ node scripts/sea.ts --out /tmp/opencode/sea-mobile-rebuild-2026-12-13/out \
    --node "$HOME/.nvm/versions/node/v26.15.0/bin/node"
sea: built devweft (155698400 bytes, unsigned) with Node v26.15.0
sea: checksums in SHA256SUMS
$ cat out/SHA256SUMS
e06b9c3382217c85a0389090207885cd40165f1a457b97b0b99b1aedfd6083f2  devweft
```

`scripts/sea.ts` builds the web UI first (step 0), embeds `packages/web/dist/*` plus `THIRD-PARTY-NOTICES.md` as SEA assets, then injects via Node 26 `--build-sea`. The clearance CSS is verified present in the built web asset: `packages/web/dist/assets/index-CYkV9oyG.css` contains `scroll-padding-bottom:calc(72px + env(safe-area-inset-bottom,0px) + var(--space-3))`. (The bundled `devweft.mjs` legitimately contains no CSS — styles ship as the `.css` SEA asset, loaded by the served page.)

| | Old binary (pre-clearance build) | New binary (this rebuild) |
|---|---|---|
| Bytes | 155,697,568 | 155,698,400 |
| sha256 | `05a2aa0e9a5e938e7954b4717d8813fd6dd1ad61b919242ec10a5e13a9c95a88` | `e06b9c3382217c85a0389090207885cd40165f1a457b97b0b99b1aedfd6083f2` |

## 2. Reinstall — binary only, home preserved

Home snapshot taken before any change to `/tmp/opencode/sea-mobile-rebuild-2026-12-13/home-backup-before-rebuild/` (command-line backup; file hashes in `home-before.sha256`).

The existing :44851 serve (pid 381933, `DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home` verified via `/proc/381933/environ`) was stopped with a single `kill -TERM 381933` (exited in ~200ms; port free). Only that process was signalled — `:4173` (pid 171391) and the unrelated `:44992` serve (pid 302394, different home `/tmp/dw-arch-verify-xoKYwt`) were never touched. Then only the binary was replaced (staged copy → `mv`), `chmod +x`, hash + `cmp` verified identical to the built artefact:

```text
$ sha256sum /tmp/devweft-sea-reinstall-sadi/bin/devweft
e06b9c3382217c85a0389090207885cd40165f1a457b97b0b99b1aedfd6083f2  /tmp/devweft-sea-reinstall-sadi/bin/devweft
$ cmp bin/devweft out/devweft && echo CMP-IDENTICAL
```

Home preservation proof (same set of files, `api-token` hash unchanged, project data intact):

```text
before: config/api-token 44 · data/devweft.db 274432 · livedata.json · ui-url.txt · logs/controller.jsonl
after:  config/api-token 44 (sha256 e16047e9… unchanged) · data/devweft.db 274432 · livedata.json · ui-url.txt · logs/controller.jsonl
  (db-wal/-shm checkpointed away on clean shutdown, recreated by the new serve — normal SQLite behaviour)
$ DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home bin/devweft task list --project demo
t1  draft  task/t1-t1  attempt 0
```

## 3. Restart serve on 127.0.0.1:44851

Started detached (nohup, same home/port/args as the previous instance; log at `/tmp/devweft-sea-reinstall-sadi/logs/serve-rebuild-2026-12-13.log`):

```text
$ cd /tmp/devweft-sea-reinstall-sadi && nohup env DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home \
    /tmp/devweft-sea-reinstall-sadi/bin/devweft serve --host 127.0.0.1 --port 44851 \
    >> logs/serve-rebuild-2026-12-13.log 2>&1 &
devweft serve: sandbox L1
devweft serve listening on http://127.0.0.1:44851
$ ss -ltnp | grep -E '44851|4173'
LISTEN 127.0.0.1:4173   pid 171391 (unchanged)
LISTEN 127.0.0.1:44851  pid 465090 (new serve; same port, same home)
```

The new serve (pid 465090) runs under a `tmux-spawn-…scope` cgroup (same pattern as the previous instance), so it persists beyond this worker session. `livedata.json` = `{"port":44851,"pid":465090}`.

## 4. Proofs

### 4a. Unauthenticated 401

```text
$ curl -s -i http://127.0.0.1:44851/
HTTP/1.1 401 Unauthorized
{"error":{"code":"unauthenticated","message":"missing or invalid credentials"}}
$ curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4173/   # -> 200 (before, during, after)
```

### 4b. `devweft ui` bootstrap

```text
$ DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home bin/devweft ui
http://127.0.0.1:44851/ui?t=<one-time ticket>   (exit 0; ticket never recorded in evidence)
```

Playwright navigates to that URL → `dw_session` cookie set (name only recorded), landing page title `DevWeft`, Dashboard rendered. Authenticated `GET /` serves the embedded UI (title `DevWeft`).

### 4c. 390px Settings clearance (Playwright headless, real clicks)

Harness: [`run-clearance.mjs`](./run-clearance.mjs) — Chromium headless (`--no-sandbox`), viewport 390×844 (phone media query `max-width:720px` active). Navigation uses real visible-button clicks: bottom-bar **More** → More-sheet **Settings** (Settings is a More-sheet section, not a bottom-bar primary — see `BOTTOM_BAR_PRIMARY` in `sections.ts`). Machine-readable output: [`run-summary.json`](./run-summary.json).

| # | Check | Result | Detail |
|---|---|---|---|
| 1 | Unauthenticated baseline → 401 | PASS | `GET /` without session → 401 |
| 2 | `devweft ui` bootstrap → landing | PASS | title `DevWeft`, Dashboard, project `demo` (`01-mobile-landing.png`) |
| 3 | More sheet opens (phone) | PASS | 9 sheet buttons incl. Settings (`02-mobile-more-sheet.png`) |
| 4 | Settings renders via More-sheet click | PASS | DEVICE / PROJECT / DOCTOR, scratch-home paths, read-only note (`03`, `05`) |
| 5 | CSS reservation live at 390px | PASS | `scroll-padding-bottom=96px`, `.shell-main padding-bottom=96px`, media720=true |
| 6 | Last line clear at max scroll | PASS | gap **158px** above bar top (note bottom 624.78, bar top 783.02) |
| 7 | `scrollIntoView({block:'end'})` clear | PASS | gap **35px** above bar top (note bottom 747.78, bar top 783.02) |

Geometry (from `run-summary.json`): bar height 61.0px (top 783.02, bottom 844); document scrollHeight 1256 vs clientHeight 844; at top-scroll the last line is 254px below the fold (gap −254 — content below the viewport, expected before scrolling). Network hygiene: 0 failed requests, 0 page errors, 0 console errors.

Method notes (honest): two discarded harness attempts are not this run's artifacts — attempt 1 clicked a sheet selector that missed (page stayed on Dashboard; measurements `null`), attempt 2's render assertion used lowercase `Device` vs the rendered `DEVICE` heading. Both were harness bugs, fixed and re-run clean; the committed artifacts are from the final clean run only. Full-page screenshots (`03`, `04`) stitch the document and paint the fixed bar over mid-page content during capture — the true-viewport captures (`05`, `06`) show the real viewport, and the geometry numbers above are the authoritative proof.

## Commands (exact, reproducible)

```bash
# 0) baseline + claim (done at session start; task ecb2e22b)
git fetch origin && git reset --hard origin/docs/foundation   # HEAD 8e56bc5

# 1) graphify before exploring
graphify query "SEA build sea.ts devweft ui serve Settings bottom bar clearance"

# 2) build SEA (Node 26; deps via pre-existing identical node_modules symlink, no install)
export PATH="$HOME/.nvm/versions/node/v26.15.0/bin:$PATH"
ln -sfn /home/sadi/Projects/DevWeft-worktrees/website-qa-defects/node_modules node_modules
node scripts/sea.ts --out /tmp/opencode/sea-mobile-rebuild-2026-12-13/out \
  --node "$HOME/.nvm/versions/node/v26.15.0/bin/node"
# -> sea: built devweft (155698400 bytes, unsigned) with Node v26.15.0

# 3) stop ONLY the :44851 serve for this home, replace only the binary, restart
kill -TERM 381933   # verified DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home via environ
mv /tmp/opencode/sea-mobile-rebuild-2026-12-13/devweft.new-staged \
   /tmp/devweft-sea-reinstall-sadi/bin/devweft && chmod +x /tmp/devweft-sea-reinstall-sadi/bin/devweft
cd /tmp/devweft-sea-reinstall-sadi && nohup env DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home \
  /tmp/devweft-sea-reinstall-sadi/bin/devweft serve --host 127.0.0.1 --port 44851 \
  >> logs/serve-rebuild-2026-12-13.log 2>&1 &

# 4) proofs
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:44851/   # -> 401
DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home /tmp/devweft-sea-reinstall-sadi/bin/devweft ui
export PATH="$HOME/.nvm/versions/node/v24.21.0/bin:$PATH"
node docs/research/evidence/sea-mobile-rebuild-2026-12-13/run-clearance.mjs   # -> 7/7 PASS
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4173/   # -> 200
```

## Evidence artifacts

| File | Bytes | sha256 |
|---|---|---|
| `screenshots/01-mobile-landing.png` | 146008 | `7fba38cc97007af0e93adfbb2c9aebecbeb7dd211630d647a0c3e5e800b2219a` |
| `screenshots/02-mobile-more-sheet.png` | 69994 | `09d59677ccd2d80adb51d2d53dcde11b315580f40fa67c75a00ebaa2fdd68bc8` |
| `screenshots/03-mobile-settings-top.png` | 110739 | `17e4658576de2e672ab0a67f45aded36d59c4091aa291e6e0a51fac41b96367a` |
| `screenshots/04-mobile-settings-bottom.png` | 112947 | `d0a3cb0f0704aa1d46216f4fa3b1ae03730c8513fd5430c9e939e1671876e353` |
| `screenshots/05-mobile-settings-viewport-top.png` | 90394 | `eb4c6fb4bd51308135b2cd8aec9c8f59c86f45727d07c8afb452aa4617cfdc1e` |
| `screenshots/06-mobile-settings-viewport-bottom.png` | 101048 | `3a0f00350a8d4590f3a63d90a68e68cba6d1f3422ca2605e3992478d69a3a2c4` |

Binary: `/tmp/devweft-sea-reinstall-sadi/bin/devweft` — 155,698,400 bytes, sha256 `e06b9c3382217c85a0389090207885cd40165f1a457b97b0b99b1aedfd6083f2` (unsigned; `cmp`-identical to the built artefact in `/tmp/opencode/sea-mobile-rebuild-2026-12-13/out/`).

## Environment / honest limitations / untouched list

- Build Node v26.15.0 (`--build-sea`); harness Node v24.21.0. Playwright `1.65.2` + Chromium from the existing `~/.cache/ms-playwright` install; headless (`--no-sandbox`), no `DISPLAY` on this host — recorded honestly, same constraint as prior browser evidence. **Nothing was installed** (symlinked existing trees only; removed after).
- Read-mostly: no task submitted, no config written, no provider touched. Setup Rescan etc. not exercised — out of scope for this packaging task.
- Untouched: `:4173` website preview (200 throughout, pid 171391), the `:44992` serve (pid 302394, different home), OmniRoute/DSH/global config, M10-06. No commit, no push, nothing published.
- `git status` after the run: only this evidence directory untracked (`node_modules` symlink removed; `packages/web/dist/` and `dist/` are gitignored build outputs).
- Headless-only limitation: a headed on-device check remains the architect's call; geometry + CSS values are device-independent.
