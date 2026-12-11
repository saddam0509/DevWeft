# M10-04 roles designer + recipes gallery — screenshot evidence

Playwright captures of the new Roles designer and Recipes gallery at
390 px and 1440 px in both themes (dark = default indigo-night, light):

- `roles-{390,1440}-{dark,light}.png` — all six role cards (Architect,
  Planner, Coder, Reviewer, Tester, Docs) with chain editor, rules
  controls, save bar, and the saved-config preview pane.
- `recipes-{390,1440}-{dark,light}.png` — all five bundled recipe cards
  with the first recipe's detail opened (`free-student`: description,
  requirements, config keys, plan button) and the file-import panel.

## Real vs fixture data

**All eight captures are real server data; nothing is fixture/mock.**

- Captured 2026-12-11 against the built `packages/web/dist` served by a
  real `devweft serve` started from this worktree with a scratch
  `DEVWEFT_HOME` outside the repo. The one-time `/ui?t=` bootstrap URL
  was minted fresh per capture and never recorded here.
- Roles shows the controller's real saved default roles from the clean
  scratch home: every role has no explicit chain, and the preview is
  genuinely blocked (`ranked-default-none`, no candidates) because the
  scratch home has no discovered models. That is the truthful first-run
  state, shown with the blocked reason rather than hidden.
- Recipes shows the five bundled recipes served by `GET /v1/recipes`;
  each card's "Requires:" line was loaded from that recipe's detail
  (`GET /v1/recipes/:id`), and the opened detail is the same real
  `free-student` recipe. No write was performed during capture.
- Theme was seeded via `localStorage["devweft-theme"]`;
  `prefers-reduced-motion` was emulated for this run, so the aurora
  layer is static in these captures.
- Chromium: `~/.cache/ms-playwright/chromium-1255` (present; no skip).
- `run.log.txt` records each capture's page heading, resolved theme,
  and `horizontalOverflow=false` — no horizontal overflow at either
  width.

Behaviour proven by the captures (in addition to the unit/server-render
tests): dark/light token switch on both new pages, sidebar vs bottom-bar
navigation to the live Roles/Recipes sections, recipe cards with real
required items, the opened recipe detail with its plan action, the roles
chain/rules editors in their (empty-chain) saved state, the labelled
saved-config preview with blocked reasons, and the import panel copy
stating that the file is previewed before anything is sent.
