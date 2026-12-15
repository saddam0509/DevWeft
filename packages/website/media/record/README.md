# Website media recording — prep (website-v2-story task 4.1)

Runnable recording scripts for the product-tour media (M4/M5 in
`openspec/changes/website-v2-story/design.md`, "Media production plan").
This task is **prep only**: scripts, a deterministic demo seed, and this
evidence README. The actual recording, scrubbing and encoding are task
4.2 — no media bytes are committed here.

- Source revision: `06b4b3d7b50546ac63b2eab4fa2fe0b738531683`
  (docs/foundation base of the R-J08 worktree; `git rev-parse HEAD` at prep time)
- Date: 2026-12-15
- OpenSpec change: `website-v2-story`, task 4.1

## Files

| File | Purpose |
|---|---|
| `plan.mjs` | The tour plan: 5 chapters (Overview, Tasks, Review, Agents, Providers), accessible-name steps, 10–20s per chapter, plus the deferred terminal/encode items. Pure data, validated on every run. |
| `seed-demo.mjs` | Deterministic disposable demo home via the existing seeder (`scripts/demo/seed.ts`, seed 1, fixed epoch `2026-12-15T08:00:00Z`). Refuses in-repo and relative homes. |
| `record.mjs` | Playwright recorder: 1440×900 dark, one WebM per chapter under `out/<chapter>/`, fresh one-time bootstrap link per chapter, loopback-only, tokens redacted from all logs. `--dry-run` prints everything and writes nothing. |
| `scrub-check.mjs` | Leak scan for text artefacts: fails on real home paths, URL/bearer tokens, and non-loopback URLs. |
| `record.test.mjs` | Prep tests (plan shape, guards, scrub patterns, dry-run writes nothing). |

## Prereqs (existing tooling only, no new dependency)

- Node ≥ 24.
- `playwright` 1.65.2 — already a dependency of `packages/devweft`
  (`packages/devweft/package.json`). The scripts import it dynamically;
  running from a checkout without `node_modules` fails with a clear message.
- A built Web UI: `npm run web:build` (serve refuses to record without
  `packages/web/dist/index.html`).
- `git` on PATH (the demo seeder creates real repos).

## Runbook

```sh
# 1. Seed a disposable demo home (deterministic: 3 projects, 42 tasks)
node packages/website/media/record/seed-demo.mjs --home /tmp/devweft-website-media-home

# 2. Build the Web UI once
npm run web:build

# 3. Record the tour (task 4.2) — or prove the plan first:
node packages/website/media/record/record.mjs --dry-run
node packages/website/media/record/record.mjs --home /tmp/devweft-website-media-home --out /tmp/tour-out --serve

# 4. Scrub-check the text artefacts before anything is published
node packages/website/media/record/scrub-check.mjs /tmp/tour-out/*/transcript.json
```

Notes:

- `--serve` starts `devweft serve --port 0` against the seeded home and
  stops it afterwards. Without it, the base URL is read from
  `<home>/data/ui-url.txt` (the one-time startup link). Either way a
  **fresh** one-time link is minted per chapter via
  `POST /v1/ui/bootstrap` — the startup link is single-use.
- Safety: loopback hosts only (`127.0.0.1`/`localhost`, http only);
  the API token is read from `<home>/config/api-token` and never logged;
  every log line strips query strings and the home path.
- Output (`out/`) is gitignored: recordings are encoded, scrubbed and
  committed by task 4.2, each video under 4 MB with poster + WebVTT.

## Verification evidence (this prep task)

- `node --test packages/website/media/record/record.test.mjs` — 6/6 pass.
- `record.mjs --dry-run` prints the full 5-chapter plan and writes nothing.
- Determinism: two seeded homes (`/tmp/opencode/rj08/home-a`, `home-b`)
  hold identical task rows (42 tasks, same ids/statuses/titles) and the
  same event count (325) with identical min/max timestamps.
- Bounded real run (prep verification, outputs kept outside the repo):
  all 5 chapters recorded against the seeded home — Overview, Tasks,
  Review, Agents, Providers — each exiting 0 with a scrub-clean
  transcript; raw WebMs 1.5–1.9 MB each (already under the 4 MB budget,
  before 4.2 encoding). Record != publish: nothing was copied in.

## Deferred to task 4.2 (recorded, not faked)

- **Terminal (TUI) chapter.** No asciinema or ffmpeg on this machine
  (checked 2026-12-15; `script` from util-linux is present). 4.2 must
  approve/install tooling or capture a real PTY session via Playwright
  video. Invented terminal output is never acceptable (design M5).
- **Encoding.** WebM/MP4 + posters + WebVTT + frame scrub (visual/OCR
  spot-check). ffmpeg is absent; installing it is an owner/dependency
  decision, not part of this prep task.
