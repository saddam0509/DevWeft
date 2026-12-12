# IMPL-BROWSER-FF-WK — Firefox/WebKit adapter evidence (headless)

**Task:** IMPL-BROWSER-FF-WK (Agent Manager `720dd1cb`) · **Phase:** audit-gap / browser evidence
**Date:** 2026-12-13 · **Base:** `origin/docs/foundation` @ `58e37d3`
**Objective:** extend the Chromium real-run (`browser-real-run-2026-12-13`) to the
Firefox and WebKit Playwright engines, headless, without sudo, into the
user-local Playwright cache only. This run does **not** claim OA-17 accepted;
it adds engine-coverage evidence for the same adapter path.

## Verdict

Both engines installed and launched **without sudo**, and the real DevWeft
Playwright adapter path ran end-to-end against each: capability routing,
loopback visual check with sha256-recorded PNG, engine-level allowlist abort
(`prodHits=0` — the in-page probe fetch to the undeclared origin was aborted
by `context.route` in both engines), one approved public origin
(`https://example.com/`, explicit approval), unapproved-production contrast,
and per-task cookie isolation. **20/20 harness checks passed, exit `0`.**
No product code changed.

**Honest adapter-scope note (not hidden):** the product adapter is
Chromium-only today — `packages/devweft/src/browser/playwright/driver.ts`
exposes only `chromium.launch`, and design D2 says "never crossBrowser".
There is no product Firefox/WebKit engine. To run the adapter's paths over
the other engines without touching product code, the harness binds
`pw.firefox`/`pw.webkit` into the adapter's driver slot
(`{ chromium: browserType }`) — a **disclosed shim** in the evidence
harness only. All adapter logic exercised (context.route allowlist, per-task
contexts, screenshot evidence sink, manager routing) is the real product
code; the engine still self-reports id `playwright-chromium` and Chromium
capabilities, which is a known metadata limitation of the shim, recorded
here rather than disguised. A product `crossBrowser` engine remains future
work requiring its own OpenSpec change.

## Install (no sudo; user-local cache only)

```bash
ln -sfn ~/Projects/DevWeft-worktrees/website-qa-defects/node_modules node_modules
export PATH="$HOME/.nvm/versions/node/v24.21.0/bin:$PATH"   # host `node` is broken here
npx playwright install firefox webkit
# → Firefox 159.0 (firefox-1572, 113.5 MiB) to ~/.cache/ms-playwright/firefox-1572
# → WebKit 27.2 (webkit-2388, 94.2 MiB) to ~/.cache/ms-playwright/webkit-2388
# → host-validation warning: missing system deps (libevent-2.1-7t64, libavif16, libmanette-0.2-0)
```

Firefox launched immediately (`159.0`). WebKit initially refused to launch —
the host validation warning is real: `libevent-2.1.so.7`, `libavif.so.16`,
`libmanette-0.2.so.0`, `libbacktrace.so.0`, `libyuv.so.0`, `libgav1.so.2`,
`libhidapi-hidraw.so.0` are absent system-wide. Instead of the suggested
`sudo npx playwright install-deps` (forbidden by this task), the missing
`.deb`s were downloaded with `apt-get download` and extracted (not installed)
under `/tmp/opencode/wk-libs`, then copied into the WebKit bundle's own
`sys/lib` directory — the WPE wrapper script sets
`LD_LIBRARY_PATH="<bundle>/lib:<bundle>/sys/lib"` and overwrites any inherited
value, which is why `LD_LIBRARY_PATH` alone did not work (verified:
even with a correct user-space `LD_LIBRARY_PATH`, `MiniBrowser` still failed
with `libevent-2.1.so.7: cannot open shared object file`). After copying the
seven libraries (plus their versioned targets) into `sys/lib`, WebKit
launched headless (`27.2`, WPE WebKit 2.55.0). No sudo, no system package
installation, no writes outside `~/.cache/ms-playwright` and `/tmp/opencode`.

The exact pre-fix WebKit failure, for the record:

```
browserType.launch: Target page, context or browser has been closed
[pid=…][err] …/minibrowser-wpe/bin/MiniBrowser: error while loading shared
libraries: libevent-2.1.so.7: cannot open shared object file: No such file or directory
(process did exit: exitCode=127)
```

## What ran

Disposable harness: [`run-browser-ff-wk-evidence.ts`](./run-browser-ff-wk-evidence.ts)
(evidence-dir local; imports the real adapter — `createPlaywrightEngine` →
`createBrowserManager` → `runCheck`/`acquire`/`select`; same fixture shapes
and assertion style as the Chromium real-run). Machine-readable output:
[`run-summary.json`](./run-summary.json).

Per engine (Firefox `159.0`, WebKit `27.2`), 10 checks each:

1. Raw headless launch smoke (independent of the adapter).
2. Capability routing: `visual`/`screenshot` → adapter engine (full);
   `dom` → cheapest qualifying (light fake).
3. Loopback visual check on a local fixture server (declared origin),
   screenshot recorded through the injected `PlaywrightEvidenceSink` with a
   real sha256.
4. Engine-level allowlist abort: the fixture page's own probe `fetch()` to
   the undeclared second loopback server was aborted by the adapter's
   `context.route` — `prodHits` delta 0 in **both** engines.
5. Real public site: `https://example.com/` visual check through the adapter
   with `approval: 'explicit'` + an explicit `isAllowedOrigin` whitelist.
   Screenshot recorded. Contrast: same origin **without** approval preloads
   no navigation (`navigationUrl() === null`).
6. Per-task cookie isolation through the adapter (task A's cookie invisible
   to B).

## Commands (exact, reproducible in this worktree)

```bash
git fetch origin && git reset --hard origin/docs/foundation   # HEAD 58e37d3
ln -sfn ~/Projects/DevWeft-worktrees/website-qa-defects/node_modules node_modules

export PATH="$HOME/.nvm/versions/node/v24.21.0/bin:$PATH"
npx playwright install firefox webkit    # user-local cache only; no sudo

# WebKit-only user-space deps (no sudo, no apt install):
mkdir -p /tmp/opencode/wk-debs /tmp/opencode/wk-libs
cd /tmp/opencode/wk-debs
apt-get download libevent-2.1-7t64 libavif16 libmanette-0.2-0 \
                 libbacktrace0 libyuv0 libgav1-2 libhidapi-hidraw0
for d in *.deb; do dpkg-deb -x "$d" /tmp/opencode/wk-libs; done
W=~/.cache/ms-playwright/webkit-2388/minibrowser-wpe/sys/lib
for f in libevent-2.1.so.7 libevent-2.1.so.7.0.1 libavif.so.16 libavif.so.16.3.0 \
         libbacktrace.so.0 libbacktrace.so.0.0.0 libgav1.so.2 libgav1.so.2.0.0 \
         libhidapi-hidraw.so.0 libhidapi-hidraw.so.0.15.0 libyuv.so.0 libyuv.so.0.0.1922 \
         libmanette-0.2.so.0; do
  cp -a /tmp/opencode/wk-libs/usr/lib/x86_64-linux-gnu/$f "$W/"
done

# the evidence run (Node 24.21.0)
node docs/research/evidence/browser-ff-wk-2026-12-13/run-browser-ff-wk-evidence.ts \
  docs/research/evidence/browser-ff-wk-2026-12-13
# → 20/20 checks passed; prodHits=0; shots=4 ; EXIT=0

# existing suites as regression evidence (unchanged product code)
DEVWEFT_BROWSER_TESTS=1 node --test \
  packages/devweft/src/browser/playwright/playwright.test.ts   # 16 pass, EXIT=0
node --test packages/devweft/src/browser/browser.test.ts        # 32 pass, EXIT=0
```

## Evidence artifacts

| File | Bytes | sha256 |
|---|---|---|
| `screenshot-firefox-loopback-visual-attempt1.png` | 7510 | `4fb983a46c15aba8b9fdcdb2fbfd554a57a7c550d95f930da19977e2d3cb44aa` |
| `screenshot-firefox-public-example-attempt1.png` | 82811 | `0cee39a98d6f339aa07551d19f34aa95e4029fddb145fe3968c0ef7173e83967` |
| `screenshot-webkit-loopback-visual-attempt1.png` | 7253 | `9add9c7a5d5ff2dc35a2c15ce0b9c27ff9e6427349cb0dd17fa2e8d471737302` |
| `screenshot-webkit-public-example-attempt1.png` | 97578 | `388a93852080511b21bfddea96b481d8b87d3ce97d3c85c77392eca8a79a66c1` |

All four are real 1280×720 PNG renders (`file` verified; PIL decoded). Both
loopback shots' corner and center pixels are `(0,0,255)` — the fixture's blue
background (deliberately different from the Chromium run's red) — in **both**
engines, proving genuine CSS-rendering captures, not stubs. The public shots
show example.com's grey chrome (`(238,238,238)` corners; Firefox center
`(108,108,108)`, WebKit center `(238,238,238)`).

## Environment

- Node `v24.21.0` (`~/.nvm/versions/node/v24.21.0/bin/node`; host `node` broken here).
- Playwright `1.65.2` (exact pin in `packages/devweft/package.json`
  `optionalDependencies`), resolved via the existing `node_modules` tree of
  a sibling worktree (symlink; removed/not part of the deliverable).
- Browsers (new, user-local `~/.cache/ms-playwright`): `firefox-1572`
  (Firefox 159.0), `webkit-2388` (WebKit 27.2 / WPE WebKit 2.55.0). Chromium
  builds pre-existed and were untouched by this task.
- WebKit system libraries: seven `.deb`s downloaded and extracted to
  `/tmp/opencode/wk-libs`, copies placed in the WebKit bundle `sys/lib`.
  **Nothing installed system-wide; no sudo used anywhere.**
- Network: loopback fixture servers (ephemeral `127.0.0.1` ports) plus the
  single whitelisted `https://example.com/` GET per engine, plus the Playwright
  CDN downloads above. No credentials, no provider config touched.

## Honest limitations

- **Shim disclosure (above):** the adapter logic is real product code, but
  it is bound to Firefox/WebKit through the harness, and the engine metadata
  (`playwright-chromium`, Chromium capabilities) does not describe the
  underlying engine. This run proves the adapter *paths* work over both
  engines; it does not ship a product cross-browser engine.
- Fixture click/form behaviour was not driven through the adapter (the port
  exposes navigate + screenshot); DOM-tier routing is proven by selection +
  the light fake, as in the Chromium run.
- Cross-browser *comparison* (same URLs rendered in all three engines) is
  shown by the three screenshot sets (this run + `browser-real-run-2026-12-13`)
  rather than a single automated diff.
- This run is evidence toward OA-17 scenario 7 prep; the OpenSpec scenario
  itself is unchanged by this task, and **OA-17 acceptance is not claimed**.

## Files (all under this directory; no product code touched)

- `REPORT.md` (this file), `run-browser-ff-wk-evidence.ts`, `run-summary.json`, 4 PNGs.
- `git status` after the run: only `docs/research/evidence/browser-ff-wk-2026-12-13/`
  untracked (plus the transient `node_modules` symlink). No commit/push (per task).
