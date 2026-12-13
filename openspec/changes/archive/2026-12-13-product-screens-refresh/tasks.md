# Tasks: product-screens-refresh (R-J02)

- [x] 1. Phone gutter: `packages/web/src/styles.css` <=720px `.shell-main` gets >= `--space-3` horizontal padding + safe-area insets; keep 78px bottom clearance and 2x2 tiles. Update the ui-premium pin and add a gutter assertion in `packages/web/test/ui-premium.test.ts`.
- [x] 2. Build web UI (`npm run web:build`); serve own controller from worktree source on a free loopback port with scratch `DEVWEFT_HOME` (0700); seed via CLI only (disposable repo, one commit, `project add`, 5-8 `task plan` tasks). No model runs.
- [x] 3. Capture the six product PNGs in place (1440x900 dark, Playwright headless, fresh `devweft ui` link per context, <400KB each); inspect every PNG for secrets/paths.
- [x] 4. Update website alt/caption text (`assets.ts` provenance, Home, HowItWorks, GetStarted) and the website tests that pin it.
- [x] 5. Checks: typecheck, oxlint on changed ts/tsx, check-boundaries, web tests, website tests, website build, `npm run check`, `openspec validate product-screens-refresh --strict`.
- [x] 6. Evidence: serve website build on a free port (not 4173); capture how-it-works at 1280/390 + Overview at 390 (dark, new gutter) into `docs/research/evidence/product-screens-refresh-2026-12-13/`; stop servers by PID only.
