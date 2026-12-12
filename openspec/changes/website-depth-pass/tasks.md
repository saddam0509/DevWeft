# Tasks — website-depth-pass (M16 / #110)

Work on branch `website/premium-redesign`. Base every worktree from that tip (or `docs/foundation` after sync) — never `origin/main`. Edit only `packages/website/**` unless a task says otherwise. No new dependencies. No public publish. No commit/push by workers. Tick boxes as you finish; report `Skills applied:` with evidence.

## 1. Assets + DESIGN contract

- [x] **1.1** Copy verified dark 1440 PNGs into `packages/website/public/product/` from evidence packs (overwrite only if identical basename already present is intentional):
  - `docs/research/evidence/ui-m9-01/tasks-1440-dark.png` → `tasks-1440-dark.png`
  - `docs/research/evidence/ui-m9-01/providers-1440-dark.png` → `providers-1440-dark.png`
  - `docs/research/evidence/ui-m9-01/settings-1440-dark.png` → `settings-1440-dark.png`
  - `docs/research/evidence/ui-m9-01/command-palette-1440-dark.png` → `command-palette-1440-dark.png`
  - Keep existing `dashboard-1440-dark.png` and `setup-detect-1440-dark.png`
  - Files: `packages/website/public/product/*`
  - Check: `ls packages/website/public/product/*.png | wc -l` ≥ 6

- [x] **1.2** Extend `packages/website/src/assets.ts` with named keys for every new PNG; update `packages/website/docs/DESIGN.md` Visuals section to list the gallery + live-fragment + TUI-stage rules (still ban third-party GIF hosts).
  - Check: `rg "tasks-1440-dark|providers-1440-dark|TuiStage|data-ui-fragment" packages/website/src/assets.ts packages/website/docs/DESIGN.md`

## 2. Live fragments + TUI stage (Home / How)

- [x] **2.1** Add `packages/website/src/components/UiFragment.tsx` — live HTML task-board or dashboard strip inside `app-frame` with `data-ui-fragment="task-board"` (or `dashboard-strip`). Honest local labels only; no fake metrics. Styles in `styles.css` under a clearly marked `/* M16-02 fragment */` block using DESIGN tokens only.
  - Mount on Home below or beside the dashboard PNG (split: PNG one section, fragment another — one idea per section).
  - Check: `rg 'data-ui-fragment' packages/website/src`

- [x] **2.2** Add `packages/website/src/components/TuiStage.tsx` — CSS/HTML TUI mission-control board (`data-tui-stage`, progressive CSS stagger + live cue). Full content in DOM from first paint; reduced-motion shows all rows static. Mount on How-it-works or Home secondary section.
  - Check: `rg 'data-tui-stage|TuiStage' packages/website/src`; no gif/cdn URLs

## 3. Page craft + moments

- [x] **3.1** Home: ensure hero has `data-enter`; wire gallery PNGs where they fit without crowding the first viewport (first viewport stays brand + one headline + one sentence + CTA + one dominant visual).
  - Files: `src/pages/Home.tsx`, `styles.css`
  - Check: first-viewport budget respected; tokens only

- [x] **3.2** HowItWorks + Audiences: add `data-moment` (`pinned-chapters` / `audience-rail`); use setup/tasks screenshots where they reinforce the story; keep claims ⊆ VISION/README.
  - Files: `src/pages/HowItWorks.tsx`, `Audiences.tsx`, `styles.css`

- [x] **3.3** Architecture + Providers: strengthen hub pulse / lane panels; set `data-moment` (`hub-pulse` / `lane-focus`); optional providers PNG in app-frame. No new deps.
  - Files: `Architecture.tsx`, `ArchitectureDiagram.tsx`, `Providers.tsx`, `styles.css`

- [x] **3.4** Platforms + OpenSource + GetStarted: `data-moment` (`os-matrix` / `licence-reveal` / `cta-enter`); settings or command-palette PNG on GetStarted if useful; CTAs remain absolute GitHub URLs.
  - Files: `Platforms.tsx`, `OpenSource.tsx`, `GetStarted.tsx`, `styles.css`

## 4. Tests + validate

- [x] **4.1** Add `packages/website/test/depth-pass.test.ts` covering: ≥6 product PNGs on disk + in `assets.ts`; `data-ui-fragment` present; `data-tui-stage` present; every explainer page has `data-moment`; no `giphy|tenor|fonts.googleapis`; reduced-motion block still kills animations.
  - Check: `npm run website:test` and `npm run website:build` exit 0

- [ ] **4.2** `openspec validate website-depth-pass --strict` green; architect updates `PROJECT-STATUS.md` + `SESSION-HANDOVER.md` after integrate (workers do not edit those).

## Worker skills (every IMPL task)

```
skills:
  - frontend-ui-engineering (compatible — layout, a11y, sharp controls)
  - openspec-apply-change (when ticking OpenSpec tasks)
  - graphify (only if reading packages/web or packages/devweft for claim accuracy)
skills_forbidden:
  - taste-skill Stop hooks (do not enable; DESIGN.md encodes the deal)
  - new npm dependencies
  - Google Fonts / analytics
```

## Parallelisation

| Worker | Tasks | Files allowed |
|---|---|---|
| m16-assets-fragments | 1.1, 1.2, 2.1, 2.2 | `packages/website/public/product/**`, `src/assets.ts`, `src/components/UiFragment.tsx`, `src/components/TuiStage.tsx`, `docs/DESIGN.md`, `src/styles.css` (M16 blocks only) |
| m16-home-how | 3.1, 3.2 | `src/pages/Home.tsx`, `HowItWorks.tsx`, `Audiences.tsx`, `styles.css` (page blocks), imports of new components |
| m16-arch-providers | 3.3 | `Architecture.tsx`, `ArchitectureDiagram.tsx`, `Providers.tsx`, related styles |
| m16-platforms-tests | 3.4, 4.1 | `Platforms.tsx`, `OpenSource.tsx`, `GetStarted.tsx`, `test/depth-pass.test.ts`, styles as needed |

Task 4.2 is architect-only after integration.
