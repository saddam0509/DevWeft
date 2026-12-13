# R-J02 product screens refresh — evidence

Date: 2026-12-13. Worker task `4d742eae` (IMPL R-J02, Phase J,
MM-14/MM-16), worktree `r-j02-product-screens`, branch
`task/r-j02-product-screens`, base `c28f6d8`. OpenSpec change
`product-screens-refresh`. No commit/push/merge, no paid call, no
install, no catalogue refresh, no model run. Loopback only.

## Phone gutter (390px)

`packages/web/src/styles.css` <=720px `.shell-main` horizontal
padding: `--space-1` (4px) -> `calc(var(--space-3) + env(safe-area-inset-*))`
each side. 78px bottom-bar clearance and the 2x2 tile grid unchanged.
Pinned in `packages/web/test/ui-premium.test.ts` (updated clearance
pin + new gutter assertion forbidding the old 4px padding).

Measured at 390x844 dark (own controller, seeded home): tiles at
x=12 and x=199 (width 179), `paddingLeft/Right: 12px`, bottom 90px,
`scrollWidth == innerWidth`, no overflow. See `overview-390-dark.png`.

## Screenshots

Captured from this worktree's build with the global Playwright
headless Chromium, 1440x900 dark, fresh one-time `devweft ui` link per
browser context (tokens never written to a file; no traces kept).
Seeded via CLI only: disposable repo (one commit),
`project add rj02`, six `task plan` tasks (all reached `ready` via
queue reconciliation; no model run).

| file | KB | shows |
| --- | --- | --- |
| dashboard-1440-dark.png | 126 | Overview: Needs attention, four 0 tiles, ready 6 |
| tasks-1440-dark.png | 153 | Tasks: status guide, All 6 / ready 6, six rows |
| providers-1440-dark.png | 109 | Providers: OmniRoute needs a key, Magpie not reachable, Ollama 1 model, LM Studio not reachable |
| settings-1440-dark.png | 31 | Settings device + project (clipped above the absolute doctor Paths) |
| setup-detect-1440-dark.png | 197 | Setup Detect step: agents, gateways, local servers |
| command-palette-1440-dark.png | 144 | Ctrl+K palette over Tasks |

Every PNG inspected: no token, no home path beyond `~`, no email, no
key. The Settings capture is clipped to the top of the view because
the doctor block below renders absolute scratch-home paths; the clip
ends at the PROJECT value. Two first-pass shots were re-taken:
Settings (first clip caught the top of the `execution-version` line)
and the palette (first shot sat over a stale TokenEconomizer panel).

## Captions

Alt/caption text updated to describe the new images: Home dashboard
(`Overview ... six ready tasks`), Home tasks (`six planned tasks
waiting at ready`), HowItWorks setup/tasks, GetStarted settings.
Claim pins in `home-terminal.test.ts` / `craft-polish.test.ts` updated
to the new alt prefix. Providers and command-palette assets are
referenced by no page today (assets module only), so they carry no
caption; their files are refreshed regardless.

## Website evidence

`website-how-it-works-1280.png`, `website-how-it-works-390.png`
(from the rebuilt site on 127.0.0.1:45373, NOT 4173): new flat
screenshots render in the app frames at both widths, title
`DevWeft — How it works`, no horizontal overflow, zero console/page
errors. `overview-390-dark.png` shows the new 12px gutter.

## Checks (this run)

- `npm run typecheck`: clean (no output, exit 0).
- `npx oxlint --deny-warnings <changed ts/tsx>`: clean.
- `node scripts/check-boundaries.ts`: `boundary check: ok`.
- `npm test --workspace=@devweft/web`: 379 pass / 0 fail.
- `npm run website:test`: 77 pass / 0 fail.
- `npm run website:build`: built.
- `npm run check`: 2151 tests, 2122 pass / 0 fail / 29 skipped.
- `openspec validate product-screens-refresh --strict`: valid;
  `openspec validate --all --strict`: 48 passed, 0 failed.

## Stop state

Own controller (PID 2246096, 127.0.0.1:35280) and website preview
(PID 2261538, 127.0.0.1:45373) stopped with SIGTERM by PID only;
ports freed, `livedata.json` removed. Owner instances untouched:
35169 -> 401 (alive), 4173 -> 200 (alive). Scratch home
`devweft-home-rj02` mode 0700, api-token 0600, left in place stopped.
