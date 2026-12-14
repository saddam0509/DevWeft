# R-K20 F4/F5/F6 fixes — evidence (rk20-ui-fixes) — 2026-12-15

OpenSpec change `rk20-ui-fixes` (task `b8bc20a5`), branch
`task/r-n14-rk20-ui-fixes`, base `1c0aa60`. Imprecise scratch instances
were used: fresh `DEVWEFT_HOME=/tmp/opencode/rk20-home`, disposable git
fixture `/tmp/opencode/rk20-fixture` (one README: "The quokka routing
guide."), project `rk20demo` registered via `project add` (no manual
sync). Screenshots: Playwright (existing `node_modules/playwright`),
scripts kept in the scratch dir (`/tmp/opencode/rk20-shots.mjs`), not
committed. All shots <300 KB.

## Findings

- **F4 — leadership-history table overlap** (evidence: `installed-e2e`
  `screenshots/07-agents-1440-dark.png`): Holder / From→to / Time columns
  collided at 1440. Fix: `.acc-history th,td` ellipsis clipping +
  `title` full text on Holder/From→to/Reason cells (`styles.css`,
  `leadership-view.ts`). Shots 03 (dark 1440), 04 (light 1440),
  08 (390): long holder/From→to/Reason values are clipped with `…`
  inside their own cells; no neighbour columns are painted over. At 390
  the table scrolls inside its `.gp-wrap` wrapper (unchanged layout).
- **F5 — knowledge search "No matches"** for words present in project
  code/README: the index had never been built for a registered project.
  Fix: registration sync (`project add` / startup seeding), completion
  sync once per project per tick, additive `synced`/`documents` API
  fields, and an honest "Nothing indexed yet" web state. Shots 02
  (hit on `quokka` immediately after `project add`, highlighted in
  README.md) and 05 (synced-empty still reads "No matches for …").
  CLI proof in the run log: `knowledge search --project rk20demo
  quokka` → `README.md  doc` right after registration.
- **F6 — task edit raced the scheduler**: a Web-UI-created task promoted
  to `running` before the edit landed. Fix: `draft-held` marker
  (`hold-draft`/`mark-ready` commands, `draftHeld` on create), "Save as
  draft" in the new-task dialog, "Mark ready" on draft tasks; held
  drafts are skipped by promotion and stay editable. Shots 06 (dialog
  with Create task / Save as draft / Cancel) and 07 (held draft `rk20-
  draft` still `Draft`, evidence shows `task-command` hold-draft marker
  + `queue-blocker draft-held`, actions: Mark ready / Edit task /
  Cancel task / Delete task).

## Shots

| File | View |
|---|---|
| `01-overview-1440-dark.png` | Overview, dark 1440 (session sanity) |
| `02-knowledge-results-1440-dark.png` | F5: `quokka` hit in README.md after `project add` |
| `03-leadership-1440-dark.png` | F4: leadership history clipped, dark 1440 |
| `04-leadership-1440-light.png` | F4: same table, light 1440 |
| `05-knowledge-empty-synced-1440-light.png` | F5: synced-empty reads "No matches", light 1440 |
| `06-newtask-dialog-1440-dark.png` | F6: new-task dialog with Save as draft |
| `07-task-draft-markready-1440-dark.png` | F6: held draft sheet with Mark ready / Edit task |
| `08-leadership-390-dark.png` | F4: leadership history at 390 (scrolls in `.gp-wrap`) |

Long-holder seed rows (super-long provider/model ids) were appended
directly to the scratch store (`leadership.acquired`/`transferred`
events) purely to exercise clipping; the owner's install was never
touched. The scratch `serve` was stopped by recorded PID after capture.
