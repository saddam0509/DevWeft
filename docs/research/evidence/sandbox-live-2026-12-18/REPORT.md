# Sandbox live run — 2026-12-18

Host: Linux cloud sandbox (not the owner's Windows laptop). Windows installation and
Windows evidence were not run here; the source run below is the sandbox result.

## Setup

- Home: `/tmp/dw-live-sandbox` (scratch)
- Project: `/tmp/dw-repo` (git repo, one initial commit)
- Controller: `node packages/devweft/src/main.ts serve --port 3011` (source build, turned off after the run)

## Results

| Step | Result |
|---|---|
| `status --json` | `{"api":"1.0.0","devweft":"0.1.0"}` |
| `project add demo /tmp/dw-repo` | registered; onboarding hint printed, no onboarding run |
| `task plan` t1/t2/t3 with `--change demo` | three draft tasks created; moved to ready (t2 held → blocked) |
| `tasks --project demo` | 3 tasks listed; `t2` blocked, `t1`/`t3` ready |
| `pack install --from valid-course --yes` | installed `official.git-fundamentals@1.0.0` (733 B, tier local, digest 9ee9494f2a6a) |
| `pack list` | 1 pack, removable, 733 B, refs 0 |
| `profile list` | five profiles, `* essential` applied |
| `doctor` | `Install profile: applied essential packs 1 installed pack bytes 733 downloads 0 baseline unverified`; no budget set (OA-34 report-only) |
| `tui --project demo` (non-TTY) | printed bounded event lines and exited 0 |

## Checks

- typecheck exit 0, lint 0 warnings / 0 errors (784 files), boundaries ok, secret scan ok.
- `web:build` ok; `website:test` 191 pass / 0 fail; `website:build` ok.
- Full `npm test` on this sandbox is recorded in PROJECT-STATUS.md; container limits (no
  `bwrap`, process-group stop) still fail some suites.

## Not verified

- Windows install and run (no Windows host access from this sandbox).
- Playwright visual/responsive checks (no browser binary installed).
