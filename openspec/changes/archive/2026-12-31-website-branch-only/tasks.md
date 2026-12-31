## 1. Remove

- [x] 1.1 Delete `site/` on `dev`
- [x] 1.2 Drop website steps from `.github/workflows/ci.yml`, root `website:*` scripts, `site/` lines in `.gitignore`, `WEBSITE_WORKSPACE_REL_PATH` in `scripts/release.ts`
- [x] 1.3 README links to the live site and the `website` branch; Setup screenshot moved to `docs/assets/readme/setup-detect.png`

## 2. Verify

- [x] 2.1 Lint, typecheck, boundaries, scripts tests, `openspec validate --all --strict`; no remaining `site/` reference outside history, archives and the website spec
- [x] 2.2 CI green on `dev` (8/8); live site unchanged after the push (production builds the `website` branch)
