# Release readiness reconciliation (docs task `dedd8d81`)

Date: 2026-12-14. Baseline: `docs/foundation` @ `4ec4916` (local worktree
`am/docs-release-reconcile`, fast-forwarded from `origin/docs/foundation`).
Skills applied: `graphify` (queries + `section` before targeted reads;
see finish report). Scope: README, FIRST-10-MINUTES, OWNER-ACTIONS
(#29/OA-11, OA-15, OA-17), ROADMAP completion matrix, and the
ubuntu-packaged-install evidence, checked against integrated behaviour.
This note **does not** mark owner acceptance passed, and no ADR, status,
handover, runbook or spec file was edited. Doc edits made by this task:
README status line + FIRST-10-MINUTES packaged-binary caveat (below).

## What changed in the docs (uncommitted, for architect review)

1. **README.md — Status line.** Was: "release 0.1 candidate … owner
   acceptance (#29) pending, no published binary yet." Still true, but
   silent on OA-15/OA-17 and on the packaged-UI limit. Now names all
   three owner gates and states plainly that the packaged binary serves
   the API only (`GET /` = honest `not-found` envelope) because web
   assets are not yet embedded; points here for detail.
2. **FIRST-10-MINUTES.md — step 1 caveat.** The guide's path is the
   source build, which is accurate. Added a note so a reader who built
   the SEA binary with `npm run sea` is not misled into expecting the
   dashboard from it.

Everything else cross-checked was found **accurate as written**;
details and the two local-gate findings below are the substance.

## Verified locally (this worktree, 2026-12-14)

| Check | Command | Result |
|---|---|---|
| Version (text + `--version`) | `node packages/devweft/src/main.ts version` / `--version` | `devweft 0.1.0`, exit 0 |
| Doctor, scratch home | `DEVWEFT_HOME=$(mktemp -d) … doctor` | Tier 1 (linux); L0/L1/L2 available; `reviewed-overlay: ok — no overlay file`; `remote-access: off` — matches FIRST-10-MINUTES step 0 and MANUAL-TEST-GUIDE §1 |
| CLI surface | dispatch table in `cli/index.ts` | `serve`, `status`, `doctor`, `version`, `ui`, `project`, `task`, `logs`, `config`, `setup`, `tui` all present — every command the README/FIRST-10-MINUTES quick start names exists |
| Protected merge refusal | `cli.test.ts` "protected merge approval is unavailable in M1 … exits 3" | Passes per-file; README/MANUAL claim accurate |
| Per-file re-runs of the flaky-under-load files | `node --test tui/model.test.ts`, `tui/app.test.ts`, `cli/cli.test.ts` | 35/35, 22/22, 17 pass + 1 skip, 0 fail |
| Lint | `npm run lint` | Exit 0 (oxlint, `--deny-warnings`) |
| OpenSpec strict | `openspec validate --all --strict` | 46 passed, 0 failed |
| Web build | `npm run web:build` | Built OK (chunk-size warning only) |
| Packaged Ubuntu install (recorded 2026-12-12, evidence §3–§5) | isolated SEA copy at `/tmp/devweft-install-test-sadi` | version/help/doctor/status/project/task/setup/ui-bootstrap/API all PASS; restart persistence PASS; real `~/.local/share/devweft` untouched |

Graphify was used before reading files (`graphify query "README first
10 minutes onboarding release readiness owner actions"`, `… "packaged
SEA binary GET / web UI embedded serve static assets"`, `… "ubuntu
packaged install evidence owner acceptance release gate"`, and
`graphify section "Quick start"`). One graph-backed claim needed care:
the living `web-ui` spec row in the 2026-12-12 audit matrix says "SEA
embeds built assets" — that is **not true of the integrated build**
(see next section); the audit's own `repository-build` row and the
OpenSpec change `sea-embed-web-ui-assets` say the opposite. The code
decides: `serve.ts` resolves `../../../web/dist` on the real
filesystem, `api.ts` serves it only when `uiDistDir !== null`, and
nothing in `scripts/sea.ts` embeds assets.

## Not true yet / in flight (honest notes)

### Packaged `GET /` serves no UI (known, tracked)

- Integrated `docs/foundation` @ `4ec4916`: `scripts/sea.ts` bundles
  only the CLI entry; the sea-config carries no `assets`.
  `cli/serve.ts:4487` resolves `fileURLToPath(new
  URL('../../../web/dist', import.meta.url))`, which cannot resolve
  inside the SEA blob. Packaged `GET /` therefore falls through to the
  API `not-found` envelope (exit behaviour proven in ubuntu evidence
  §4.1). `scripts/sea-smoke.mjs` tolerates either 200 (embedded) or
  404 (packaged, no assets).
- The fix is **in flight, not integrated**: OpenSpec change
  `sea-embed-web-ui-assets` (approved `b071492`, present on
  `docs/foundation` as specs only). Implementation lives as
  **uncommitted edits in the `impl-sea-ui-assets` worktree**
  (`api.ts`, `api/types.ts`, `api/index.ts`, `web-ui.test.ts`,
  `cli/serve.ts`, `scripts/sea.ts`, `scripts/sea.test.ts` modified;
  `api/sea-assets.ts` untracked, 51 lines). Task `cc22f8e6` is
  `in_progress`; its REVIEW (`4feb0a32`) is blocked on it. The design
  is sound (SEA `assets` + `node:sea` `getAsset`, on-disk dist keeps
  precedence, absence keeps the 404 envelope) but **no packaged
  `GET /` 200 has been demonstrated** and nothing is committed.
- Until that lands and is reviewed: README/FIRST-10-MINUTES now say
  the packaged binary is API-only and the source build is the UI path.
  The living `repository-build` spec still tolerates either answer;
  the change tightens it to require the embedded 200.

### Local gate findings (recorded, not fixed by this docs task)

1. **`npm run check` flaked once under load, then passed per-file.**
   A full run in this worktree failed `cli.test.ts`, `tui/app.test.ts`
   and `tui/model.test.ts` with "Promise resolution is still pending
   but the event loop has already resolved". Re-running each file
   individually passed (35/35, 22/22, 17+1 skip). Recorded as
   load-sensitive flake, not a product regression; the architect may
   want a CI-side watch. CI on `docs/foundation` was green at the
   2026-12-12 audit (runs `49006453287`, `49003026105`).
2. **`node scripts/release.ts check` exits 1 locally** after a fresh
   `web:build`: "NOTICE text is stale in THIRD-PARTY-NOTICES.md" for
   `es-toolkit@1.53.2`, `playwright@1.65.2`, `playwright-core@1.65.2`.
   The components and versions are present in THIRD-PARTY-NOTICES.md
   (lines 22, 40, 41); the generated NOTICE **text** differs from what
   the gate computes from the installed tree. This task did not
   regenerate notices (release-gate act, out of docs scope). Before
   any tag, the architect/owner should re-run `release:check` on a
   clean `npm ci` checkout and regenerate if reproduced; if CI's
   licence gate is green there, record why the local tree differs.
   The runbooks' "Expected evidence" for this command describes the
   passing state correctly; they are not edited to endorse a failing
   gate.

## Owner-only remaining (unchanged by this task; not marked passed)

| Gate | Owner action | Code state | Blocks |
|---|---|---|---|
| 0.1 (#29) | **OA-11**: run scenarios 8, 9, 10 (RELEASE-0.1-RUNBOOK) + gate outputs on #29 | M1-13 integrated; runbook present | Release 0.1 acceptance/tag |
| 0.2 (#39) | **OA-15**: run scenarios 1–4 (RELEASE-0.2-RUNBOOK) and tag | Integrated `181807c`; #39 closed for code | Release 0.2 tag |
| 0.3 (#49) | **OA-17**: run scenarios 6–7 (RELEASE-0.3-RUNBOOK) and tag; scenario 7 needs the OA-14 Playwright engine | Integrated `7420b0c` | Release 0.3 tag |
| Packaging | Publish/tag any release; code signing (OA-9, paid) | SEA builds unsigned; no tag, no GitHub release exists | Any "published binary" claim |
| Website | Publish `packages/website` to a free static host (DEPLOY.md) | Build verified locally/CI; unpublished | "Live website" claims |
| M10-06 | **OA-20**: claim held by errored primary session; architect cannot force-release | Fix on draft PR #97, base `docs/foundation`; CI green | M10-06 integration; sandbox hole stays open |
| OA-19 | Mermaid licence exceptions or keep source-view fallback | Diagrams ship as source (honest fallback) | Nothing (explicitly non-blocking) |

ROADMAP's completion matrix agrees with this table: every row still
carries a "Release acceptance still required" entry, and row 8
(packaging) calls out Ubuntu install/launch/upgrade/rollback — the
2026-12-12 ubuntu evidence covers install + launch + restart on
isolated paths, **not** upgrade/rollback, and not the packaged UI.

## Cross-check verdicts, claim by claim

- **README "What it does today"** — accurate at `4ec4916`: single-writer
  serve + loopback client; lifecycle with bounded retries (3) and
  restart reconciliation; per-task clones; L0/L1/L2 with Windows L0;
  free-only + reviewed overlay; web UI in source mode; TUI degrading
  outside a TTY; per-attempt MCP tools; OpenSpec workflow. One soft
  spot remains the status line (fixed above).
- **README Quick start** — commands verified (see table). The
  `allowedRunners` + overlay sentence matches RELEASE-0.1-RUNBOOK.
- **README Known limits** — accurate; unchanged. (macOS "proven on
  GitHub runners, not yet on a real Mac with a real agent" matches the
  audit matrix rows for `platform`/`worker-sandbox`.)
- **FIRST-10-MINUTES** — accurate for the source build; steps 0–4
  commands and expected outputs match the CLI. The fake-runner
  shortcut in step 4 correctly defers to the runbook. Added caveat
  covers the packaged path.
- **MANUAL-TEST-GUIDE** — read in full; claims match code and tests
  spot-checked here (doctor output, exit-4 status with no controller
  per ubuntu evidence §2, exit-3 approve-merge, fake-runner outcomes).
  No edit needed; its §6 remains the owner acceptance run (OA-11).
- **OWNER-ACTIONS** — OA-11/OA-15/OA-17 statuses confirmed still Open
  and correctly worded; not edited (owner register is the lease
  holder's to maintain, and this task must not mark acceptance).
- **ROADMAP completion matrix** — consistent with the audit matrix
  (2026-12-12) and with ubuntu evidence; no row overstates. One stale
  count noted by the audit and left untouched here (lease-holder
  file): M0 row still says "32 living specs"; actual is 44 (46 OpenSpec
  items validate strict today, including the in-flight SEA change).
- **Ubuntu packaged-install evidence (2026-12-12)** — honest for its
  date: §4.1 recorded packaged `GET /` = 404 before embed landed.
- **Post-embed (2026-12-13):** `sea-embed-web-ui-assets` integrated;
  REVIEW `4feb0a32` finished; README/FIRST-10 caveats removed
  (`9603c6e`). Fresh isolated reinstall + app E2E evidence is the
  next acceptance layer (tasks `c7862207` / `08958c51`).

## Follow-ups for the architect (not this task)

1. ~~Land/review `sea-embed-web-ui-assets`~~ **done** (`4feb0a32`).
2. ~~Resolve the `release:check` stale-NOTICE finding~~ **cleared** on
   `docs/foundation` HEAD (`npm run release:check` → ok, 54 bundled).
3. OA-20: release REVIEW M10-06 (`f7f40df3`, held by `92f67aac`) when
   the primary can run a turn; do not kill/replace it for the claim.
4. Owner gates OA-11/OA-15/OA-17 remain the only path to a tagged
   release; nothing in this note changes that.
5. Integrate SEA reinstall + APP-E2E evidence when workers finish;
   then consider BLA assessment.
