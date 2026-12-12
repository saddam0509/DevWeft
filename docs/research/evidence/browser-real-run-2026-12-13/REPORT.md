# IMPL-AUDIT-05 — Browser real-site evidence (Playwright adapter)

**Task:** IMPL-AUDIT-05 (Agent Manager `df7b8954`) · **Phase:** audit-gap / browser evidence
**Date:** 2026-12-13 (run clock: 2026-12-12T20:23Z) · **Base:** `origin/docs/foundation` @ `3e31d5e`
**Objective:** one real Chromium run through DevWeft's Playwright adapter (loopback fixture +
allowlist abort + evidence hashes). No Lightpanda (OA-9). Results attach to OA-17 scenario 7 prep.

## Verdict

Adapter path works end-to-end against a real browser: capability routing, engine-level
allowlist abort (`prodHits=0`), declared-origin navigation, per-task isolation, and
sha256-recorded PNG evidence — including one real public site (`https://example.com/`)
reached only through the adapter with an explicit-approval production origin. `16/16`
harness checks passed, exit `0`. No product code changed.

## What ran

Disposable harness: [`run-browser-evidence.ts`](./run-browser-evidence.ts) (evidence-dir
local; imports the real adapter — `loadPlaywrightEngine` → `createBrowserManager` →
`runCheck`/`acquire`). Machine-readable output: [`run-summary.json`](./run-summary.json).

Steps exercised against the **real** Playwright package + Chromium:

1. `loadPlaywrightEngine` → `ready` (real `playwright@1.65.2`, optional dep of
   `packages/devweft`).
2. Capability routing: `visual`/`screenshot` → `playwright-chromium` (full fidelity);
   `dom` → cheapest qualifying engine (light fake); `crossBrowser` → `null`
   (honestly unsupported — no engine declares it, per D2).
3. Loopback visual check on a local fixture server (declared origin), screenshot
   recorded through the injected `PlaywrightEvidenceSink` with a real sha256.
4. Allowlist: manager `route()` — declared origin `allowed`, undeclared second
   loopback server `aborted`; and the fixture page's own probe `fetch()` to the
   undeclared origin was aborted by the adapter's engine-level `context.route`
   (`prodHits=0` — the undeclared server received **zero** requests).
5. Real public site: `https://example.com/` visual check through the adapter with a
   declared production origin + `approval: 'explicit'` (manager `effectiveOrigins`
   requires it) and an explicit `isAllowedOrigin` whitelist in the harness.
   Screenshot recorded. Contrast: the same origin **without** approval preloads no
   navigation (`navigationUrl() === null`) — nothing real is reached.
6. Per-task cookie isolation through the adapter (task A's cookie invisible to B).

## Commands (exact, reproducible in this worktree)

```bash
# 1) reset + claim (done at session start; logs in task df7b8954)
git fetch origin docs/foundation main
git reset --hard origin/docs/foundation          # HEAD 3e31d5e

# 2) point at the already-installed playwright 1.65.2 (no install performed)
ln -sfn /home/sadi/Projects/DevWeft-worktrees/website-qa-defects/node_modules node_modules

# 3) the evidence run (Node 24.21.0; system `node` fails on this host)
~/.nvm/versions/node/v24.21.0/bin/node \
  docs/research/evidence/browser-real-run-2026-12-13/run-browser-evidence.ts \
  docs/research/evidence/browser-real-run-2026-12-13
# → 16/16 checks passed; prodHits=0; shots=3 ; EXIT=0

# 4) existing suites as regression evidence
DEVWEFT_BROWSER_TESTS=1 ~/.nvm/versions/node/v24.21.0/bin/node --test \
  packages/devweft/src/browser/playwright/playwright.test.ts   # 16 pass, EXIT=0
~/.nvm/versions/node/v24.21.0/bin/node --test \
  packages/devweft/src/browser/browser.test.ts                  # 32 pass, EXIT=0
```

## Evidence artifacts

| File | Bytes | sha256 |
|---|---|---|
| `screenshot-audit05-loopback-visual-attempt1.png` | 6375 | `fe534e623994daf6027d4a3e534c313cd21183d028a3077d69b5367416e96ff0` |
| `screenshot-audit05-public-example-attempt1.png` | 82613 | `d417c24266429c9138024a736feccb590e05cab7bb86da042cb2e6270bef20d6` |
| `screenshot-audit05-public-noapproval-attempt1.png` | 4254 | `3878570f4a62a0d65f57cf1754e0269e56ec797f4e36e26b44c172eb6e800401` |

All three are real 1280×720 PNG renders (`file` verified; PIL decoded). The loopback
shot's corner pixel is `(255,0,0)` — the fixture's red background — proving a genuine
CSS-rendering capture, not a stub. The no-approval shot is a blank-page capture
(nothing preloaded), recorded honestly rather than hidden.

## Environment

- Node `v24.21.0` (`~/.nvm/versions/node/v24.21.0/bin/node`; host `node` broken here).
- Playwright `1.65.2` (exact pin in `packages/devweft/package.json`
  `optionalDependencies`), Chromium `chromium-1255` ("Google Chrome for Testing
  159.0.8154.6") from the existing `~/.cache/ms-playwright` install. **Nothing was
  installed** — the harness only linked an existing `node_modules` tree for the run
  (symlink removed afterwards; not part of the deliverable).
- Network: loopback fixture servers (ephemeral `127.0.0.1` ports) plus the single
  whitelisted `https://example.com/` GET. No credentials, no provider config touched.

## Honest limitations

- The fixture's red-page click/form behaviour was not driven through the adapter
  (the port exposes only navigate + screenshot); the manager's DOM-tier routing is
  proven by selection + the light-fake run, and the engine-level abort by the
  in-page probe fetch (`prodHits=0`).
- The unapproved-production visual check "passes" as a blank-page screenshot; the
  honest signal is `navigationUrl() === null`, which is asserted and recorded.
- This run is evidence for OA-17 scenario 7 prep; the OpenSpec scenario itself is
  unchanged by this task.

## Files (all under this directory; no product code touched)

- `REPORT.md` (this file), `run-browser-evidence.ts`, `run-summary.json`, 3 PNGs.
- `git status` after the run: only `docs/research/evidence/browser-real-run-2026-12-13/`
  untracked. No commit/push (per task).
