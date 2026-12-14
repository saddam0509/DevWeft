# R-N06 Web UI functional audit — evidence (2026-12-14)

Functional audit of every reachable Web UI control, report-only (no product
source edited). Defects: [`defects.md`](defects.md). Raw machine output:
[`findings.json`](findings.json) (1,039 rows). Script: [`audit.mjs`](audit.mjs).

**Build audited:** `062b3eb5095c1724e56b8e693e02df1623a1cbcd`
(`chore(graph): refresh after R-H16..R-H19 integration`), worktree branch
`task/r-n06-webui-functional-audit`, SEA binary `dist/devweft` built with
Node v26.15.0, served on a **copy** of the review test home
(`~/.local/opt/devweft-review/devweft-home-real2` →
`/tmp` scratch home). The owner's running controller and
`~/.local/opt/devweft-review/bin` were never touched. One-time UI links were
minted fresh per browser context and never persisted or printed.

## Rerun

```bash
# from repo root; requires dist/devweft (npm run sea) and Playwright in ../DevWeft/node_modules
node docs/research/evidence/webui-functional-audit-2026-12-14/audit.mjs --selftest
node docs/research/evidence/webui-functional-audit-2026-12-14/audit.mjs
# env overrides: AUDIT_BIN, AUDIT_HOME_SRC, AUDIT_REPO, AUDIT_MAX_SHOTS, AUDIT_FULL_VPS
```

The script spawns its own `serve` on a scratch copy of the review home,
mints a fresh one-time link per viewport, clicks safe controls (destructive
and consequential ones are opened then cancelled; secret fields are never
filled), scans for no-name/small-target/overflow/padding/contrast, captures
≤60 screenshots (<300 KB each), and writes `findings.json`. Verification
re-probes (`/tmp/verify*.mjs` during this audit) are the role-based checks
summarised in `defects.md` FP-1…FP-7; rerun them the same way if needed.

## Coverage

Full activation pass at **1440×900 dark** and **390**; static+theme+keyboard
passes at **1440 light, 1024, 768** (activations skipped there — recorded as
"static-only pass" in `findings.json` skipped list). Keyboard Tab pass ran on
Overview at every viewport (30 stops; first stops recorded in `findings.json`
exercised list — light/1024/768 passes actually started mid-page because the
Overview pass ran while the Tasks area was still active; treat those three
orders as invalid, 1440-dark and 390 orders are valid).

| Area / tab | 1440-dark activated | 390 activated | Light/1024/768 |
|---|---|---|---|
| Overview | 21 | 20 | static only |
| Tasks & reviews › Tasks | 22 | 21 | static only |
| Agents › Workers | 20 | 20 | static only |
| Providers › Connections | 13 | (static) | static only |
| Knowledge › Skills | 7 | (static) | static only |
| Settings › Setup | 21 | (static) | static only |
| Activity › Logs | 4 | (static) | static only |
| Projects | 6 | 4 | static only |
| Task sheet | 22 | (static) | static only |
| Command palette (Ctrl+K) | ✓ open/type/Escape | ✓ | — |
| Project switcher | ✓ open/dismiss | ✓ | — |
| Phone More sheet | — | ✓ opened | — |
| Theme toggle | ✓ verified flip | ✓ | ✓ (light pass) |

212 exercised activations total (144 clean, 56 click-failed — all harness
index-drift, see defects FP-3). 41 skipped: 27 static-only viewports,
12 untouched form fields (no submit; secret fields never filled), 2 search
fields that could not be focused by index (both verified focusable by role).

**Not reached by the sweep** (tab clicks were exercised, but activation
counts above show only first tabs because later tabs inherit the same
controls): Approvals, Roles, Keys, Plugins, Recipes, General, About were
visited and statically scanned; Keys was additionally verified in depth via
re-probe (all 8 vault fields labelled; see FP-2). A fix-wave rerun should
log per-tab exercised counts.

## Screenshots (28 files, all <300 KB)

Sweep: `shot-01…10` (1440-dark per area + palette + task sheet),
`shot-11…14` (390). Verification: `verify-theme-light`, `verify-light-overview`,
`verify-light-providers`, `verify-palette`, `verify-projects`,
`verify-keys*`, `verify-provider-test`, `verify-setup*`, `verify-task-sheet*`,
`verify-390-agents`.

## Baseline

`npm run check` on this tree: **2181 pass / 0 fail / 29 skipped** (2210 tests).
Two audit-sweep runs aborted early and were superseded (palette-overlay
intercept; two-argument `page.evaluate`) — final `findings.json` is from the
completed run; the two aborted runs' servers were stopped by PID.

## Notes on method and limits

- "No-op" detection compared body-text length + interactive-name set after
  700 ms; pure theme flips and same-view tab re-clicks are missed (FP-1/FP-4).
- Accessible-name extraction did not resolve `<label for>` (FP-2).
- Index-based clicking drifts when lists re-render (FP-3); role-based
  re-probes are the authority for every "click-failed/no-op" claim in
  `defects.md`.
- Contrast was computed in-page (fg vs nearest opaque ancestor bg, WCAG 2.2
  thresholds 4.5:1 / 3:1 large) — zero hits; token-level guarantee also
  exists in `test/tokens-contrast.test.ts`.
- Horizontal page overflow: none at any width (390 `scrollWidth == clientWidth`);
  the WD-01 clipping is *inside* the timeline panel, not page-level.
