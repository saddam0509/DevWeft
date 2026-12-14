## Why

The owner (2026-12-14) wants DevWeft to teach people to build real software with AI the way real work happens, "not like a book but in an interactive way". The model case: a university student in a multi-storey apartment sees that residents report repairs in a WhatsApp group, the building manager loses track, workers do not show up, payments are forgotten and the committee is unhappy. The student builds a zero-cost app with free AI providers and Google Drive backup that has users, a complaint form, status, cost and follow-up.

The learner should live that journey: see the problem, do their own research (inside DevWeft or by uploading notes), turn it into an OpenSpec proposal, keep files safe in git, design and build the app with free providers while DevWeft suggests and explains, test it and ship it. The owner expects this to build confidence and show what a real work environment is like, for newcomers and, optionally, professionals.

DevWeft already has a learning layer (`learning-support`: student preset, explanations by eligible models only, Git command equivalents, guided debugging, free-first ordering). This change adds the missing piece: structured, case-based learning paths.

## What Changes

- **Learning path engine.** A path is a versioned case definition (story, stages, artefact checks, hints, glossary) shipped as data. Progress is stored locally per learner and per project.
- **Ten stages per case, checked on real artefacts:** Problem → Research → Requirements (OpenSpec) → Design → Safe keeping (git) → Build with free AI → Test → Ship → Operate and secure → Retrospective. A stage passes when its check passes on the learner's own project (for example "the OpenSpec change validates", "a commit reached the learner's remote", "the tests pass"), never on a quiz score.
- **Research stage.** The learner interviews the case's stakeholders (manager, resident, committee member), played by an eligible free or local model, or by scripted answers when no model is eligible. They may instead upload their own notes, which stay local.
- **Build coaching.** The learner writes the instruction to the AI. DevWeft shows a suggested improvement and explains the resulting change (reusing explanation records), and the learner chooses.
- **Two modes.** Guided: hints, glossary and explanations at every step. Professional: guidance hidden, checks only.
- **Flagship case (owner decision): apartment complaints.** The learner builds an installable web app with Google Sheets/Drive for data and backup and free static hosting.
- **Track order after the flagship (owner decision):** MCP and an AI feature, then hosting and networking, then testing and CI, then security. Each later track is its own change.
- **Surfaces.** A Learn area in the Web UI and a learning-path view in the TUI.
- **Design companions** (change `design-companions`) are used in the Design stage.

## Capabilities

### New Capabilities

- `learning-paths`: the engine, stages and artefact checks, research stage, coaching, modes, progress and the flagship case.

## Impact

- **Code:** packages/devweft (path engine, checks, progress store, API routes), packages/web (Learn area), packages/devweft/src/tui (path view), case data under a `learning/cases/` folder.
- **No new npm dependency.** Checks reuse existing modules (OpenSpec validation, git, test runner, catalogue eligibility).
- **Navigation:** a Learn area changes the DESIGN §06 information architecture (ADR-041); see design.md.

## Traceability

- **PRD:** DW-026, DW-021, DW-022, DW-023.
- **ADRs:** ADR-021, ADR-028, ADR-035, ADR-036, ADR-041.
- **Related specs:** learning-support, specialist-integrations, provider-eligibility.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** student preset first run.

## Sequencing and approvals

- **Sequence (owner decision 2026-12-14):** specify now; implement after the Web UI and TUI are owner-accepted.
- **Owner approval required:** the ADR-041 navigation amendment (a Learn area); any new dependency; the wording and story of each case before it ships.

## Out of scope

- DevWeft holding the learner's Google, GitHub or hosting credentials. The learner connects their own accounts in their own tools; DevWeft checks results only.
- Grading, certificates or leaderboards.
- Paid model use in any stage.
- Tracks other than the flagship (separate changes).
