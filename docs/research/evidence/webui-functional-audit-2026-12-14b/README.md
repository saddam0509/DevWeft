# R-N10 Web UI re-audit after wave 2 — evidence (2026-12-14)

Report-only re-audit of the current Web UI after the wave-2 screens
(Accounts, Architect leadership, Project detail tabs, Knowledge Search,
Skill registry, Models, Settings › Security/Device/Local models, task
lifecycle actions). No product source was edited. Defects and WD-xx
re-verification: [`defects.md`](defects.md). API-to-UI coverage:
[`api-coverage.md`](api-coverage.md). Raw machine output:
[`findings.json`](findings.json) (sweep, 783 rows) and
[`probe-findings.json`](probe-findings.json) (127 role-based checks) +
[`probe-lifecycle.json`](probe-lifecycle.json). Scripts: [`audit.mjs`](audit.mjs)
(extended R-N06 sweep), [`probe.mjs`](probe.mjs) (wave-2 deep probe),
[`probe-lifecycle.mjs`](probe-lifecycle.mjs) (lifecycle confirms).

**Build audited:** `e069a11` (`docs: R-N07 integrated`), worktree branch
`webui-reaudit`, SEA binary `dist/devweft` built with Node v26.15.0
(`PATH=$HOME/.nvm/versions/node/v26.15.0/bin:$PATH npm run sea`), served
on a **copy** of the review test home
(`~/.local/opt/devweft-review/devweft-home-real2` → `/tmp` scratch home).
The owner's running controller and `~/.local/opt/devweft-review/bin`
were never touched. One-time UI links minted fresh per run; every server
was stopped by PID (`server stopped pid …` in each script's log). The
`node_modules` symlink used for Playwright resolution was removed after
the runs.

## Rerun

```bash
# from repo root; requires dist/devweft (npm run sea, Node v26.15.0) and
# Playwright (symlink ~/Projects/DevWeft/node_modules if this worktree lacks one)
~/.nvm/versions/node/v26.15.0/bin/node docs/research/evidence/webui-functional-audit-2026-12-14b/audit.mjs --selftest
~/.nvm/versions/node/v26.15.0/bin/node docs/research/evidence/webui-functional-audit-2026-12-14b/audit.mjs
~/.nvm/versions/node/v26.15.0/bin/node docs/research/evidence/webui-functional-audit-2026-12-14b/probe.mjs
~/.nvm/versions/node/v26.15.0/bin/node docs/research/evidence/webui-functional-audit-2026-12-14b/probe-lifecycle.mjs
# env overrides: AUDIT_BIN, AUDIT_HOME_SRC, AUDIT_REPO, AUDIT_OUT, AUDIT_MAX_SHOTS, AUDIT_FULL_VPS
```

Each script spawns its own `serve` on a scratch copy of the review home,
mints a fresh one-time link per run/context, clicks safe controls
(destructive/consequential ones are opened then cancelled; secret fields
never filled), scans for no-name/small-target/overflow/padding/contrast,
and writes its JSON. Screenshots land in `screenshots/`, all <300 KB.

## Coverage

Full activation at **1440×900 dark, 1440 light, 1024, 768, 390** (unlike
R-N06, every viewport got the full pass). 752 exercised activations in
the sweep plus 127 probe checks. Keyboard Tab pass on Overview at every
width (24 stops desktop; metric cards first at 390).

| Screen | How verified |
|---|---|
| Providers › Accounts, Models | Probe: tab reached by role at all widths; screens render (empty states correct for test home) |
| Knowledge › Search | Probe: submitted "sql" → honest empty state; desktop submits render |
| Knowledge › Skills (registry/paths) | Probe + screenshot: inline Confirm/Cancel for "Mark verified" works |
| Agents › Workers (leadership editor) | Probe: editor opens, auto-selection draft state correct |
| Settings › Security, Device, Local models | Probe: all tabs reachable by role at all widths; Device shows measured readings |
| Project detail (4 tabs) | Probe: all tabs open/render at all widths; tablist semantics at 390 |
| Task lifecycle confirms | `probe-lifecycle.mjs`: awaiting-review task → "Request changes" confirm opened and cancelled; other actions correctly not offered for that state (state-gated, `tasks-model.ts`) |
| Command palette, theme toggle, phone More sheet, bottom bar | Probe + sweep |

**Known harness limits (same family as R-N06):** the sweep's index-based
clicker loses sync when views re-render (337 "click-failed" rows, all
disproven by role-based probes — see FP-3 in defects.md); the sweep
sometimes fails to reach later tabs (FP-4) — the probe reached every tab
by role at every width. Lifecycle actions for running/leased/blocked
task states could not be exercised because the test home has no task in
those states; their confirm text is defined in `tasks-model.ts` and the
confirm machinery was verified on the awaiting-review path.

## Screenshots (131 files, all <300 KB)

`screenshots/shot-01…58` — sweep per viewport (overview, each area's
first tab, palette, task sheet, WD tab strip).
`screenshots/probe-101…171` — probe per wave-2 screen × viewport
(accounts, models, knowledge-search, skills, leadership, security,
device, local-models, project-detail ×4 tabs, task-sheet, keyboard,
plus `probe-170-wd01-workers-390`).
`screenshots/probe-201…202` — lifecycle probe (awaiting-review sheet,
Request changes confirm target).

## Verdict summary

- **WD-02…WD-16, WD-20: fixed.** Target sizes ≥40 px (≥44 px at 390)
  across the app; tabs are a real tablist with arrow keys; bottom-bar
  padding 8 px.
- **WD-01, WD-17 (inline-form remainder), WD-18: still open (minor).**
- **WD-19: still observed once under fast synthetic clicking; not
  reproduced by the paced probe.** Keep as watch.
- **New (RD-01…RD-07):** 29 px-wide icon buttons (More actions / Open
  project), inline-Cancel focus loss, 30 px timeline rows, 36 px
  Knowledge fields, one 404 console-noise request, one 400 (WD-19
  family).
- **API coverage:** every R-N gap route now has a UI caller; the only
  caller-less routes are unused by design (see api-coverage.md).
- **No blockers.**
