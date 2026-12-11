# Tasks

## 1. First-10-minutes guide

- [x] 1.1 Write `docs/operations/FIRST-10-MINUTES.md` covering: scratch `DEVWEFT_HOME`, `npm ci`/`web:build`, `dw serve`, open web UI, setup/discovery wizard steps, dashboard glance, add scratch project, plan one fake-runner task, what success looks like; link MANUAL-TEST-GUIDE and RELEASE-0.1-RUNBOOK for deeper steps. Verify: file exists; every command is copy-pasteable; no secrets.
- [x] 1.2 Cross-check commands against `docs/operations/MANUAL-TEST-GUIDE.md` §§0–3 and current CLI help (`node packages/devweft/src/main.ts --help` / `config explain`). Verify: no invented flags; mismatches noted and fixed.

## 2. Screenshots and README

- [x] 2.1 Capture wizard and dashboard screenshots at ≈390 and ≈1440 (light and dark if theme toggle exists) into `docs/research/evidence/first-10-minutes-2026-12-11/` with `manifest.txt` (viewport, theme, page, commit SHA). Verify: PNGs present; `rg -i 'sk-|api[_-]?key|token|Bearer|AKIA' docs/research/evidence/first-10-minutes-2026-12-11/` finds nothing in adjacent text; visual check for secrets.
- [x] 2.2 Update `README.md`: short “First 10 minutes” blurb linking the guide; embed or link 2–4 representative screenshots. Verify: links resolve; README still builds as Markdown.

## 3. Validation

- [x] 3.1 Run `openspec validate m11-03-first-ten-minutes --strict`. Verify: exit 0.
- [x] 3.2 Finish IMPL `88a64a87` with WORKER-PROCEDURE report (Skills applied evidence). Do not commit, push, edit ADRs/AGENTS/status/handover, or archive OpenSpec.

## Workflow follow-up

- Architect reviews evidence, commits on the task branch, merges into `docs/foundation`, pushes, finishes REVIEW, closes #100.
