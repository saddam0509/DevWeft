## Context

`learning-support` gives DevWeft a student preset, explanation records produced only by eligible models, Git command equivalents, a guided debugging checklist and free-first ordering. Learning paths sit on top: they sequence real work into stages and check the learner's own artefacts. The persona is P1 "student-beginner: learn by building, safely" (docs/research/evidence/ux-research-2026-12-13/REPORT.md), extended with a professional mode.

## Decisions

### D1. A case is data, not code

`learning/cases/<case-id>/case.json` (schema-validated) holds the story scenes, stakeholder briefs, stage list, check ids, hints and glossary. Stage checks are named functions in the engine (`openspec-valid`, `git-remote-has-commit`, `tests-pass`, `url-responds`, `file-exists`, `learner-confirms`). A case can only reference registered checks, so content cannot run code.

### D2. Stages and their checks (flagship)

| Stage | What the learner does | Check |
|---|---|---|
| 1 Problem | Watches the WhatsApp-group story scenes and lists the problems they see | at least 5 problems recorded (`learner-confirms` + count) |
| 2 Research | Interviews manager, resident, committee; or uploads notes | 3 interviews or 1 upload saved |
| 3 Requirements | Turns findings into an OpenSpec proposal with DevWeft's help | `openspec-valid` on the learner's change |
| 4 Design | Sketches screens in a design companion | design files present in `design/` |
| 5 Safe keeping | Creates a repo and pushes | `git-remote-has-commit` |
| 6 Build | Instructs the AI; reviews suggestions and explanations | app builds; complaint form, status, cost, follow-up present |
| 7 Test | Writes and runs tests | `tests-pass` |
| 8 Ship | Deploys to free static hosting | `url-responds` with the app title |
| 9 Operate and secure | Sets up Drive backup, reviews secrets and access | backup file present; no secret found in the repo |
| 10 Retrospective | Writes what went well and what to change | `learner-confirms` |

### D3. Research stakeholders

Each stakeholder has a brief (goals, pains, facts they know, things they will not say unless asked). Interviews run on an eligible free or local model under the spend policy (ADR-021). With no eligible model, scripted answers keyed on topics are used, and the UI says so. Uploaded notes stay in the local project; they are never sent to a model without the learner choosing to.

### D4. Coaching without taking over

The learner's instruction is sent as written. DevWeft may show one suggested rewrite with the reason ("say which fields the form needs"); the learner picks which one to run. Every resulting change gets an explanation record (existing requirement), labelled as model output.

### D5. Modes

Guided shows hints, glossary terms at first use and explanations. Professional hides them; checks are identical. Switching modes never resets progress.

### D6. Flagship stack (owner decision)

An installable web app (PWA) the learner builds with plain HTML/CSS/JS or a framework they choose, Google Sheets as the data store through the learner's own Google account, daily export to Google Drive, and free static hosting (GitHub Pages or Cloudflare Pages). DevWeft guides; the learner's accounts and credentials stay in the learner's own browser and tools.

### D7. Navigation

A ninth "Learn" area is the clearest home, but DESIGN §06 fixes eight areas (ADR-041). Options: (a) amend ADR-041 to add Learn, (b) put Learn under Knowledge. This needs an owner decision before implementation; default (b) if no amendment is approved.

### D8. Platforms

Checks shell out to git and the test runner already used by DevWeft; path handling follows ADR-023 (Linux, macOS, Windows). `url-responds` uses the existing HTTP client with a timeout and no credentials.

## Open questions

- ADR-041 amendment for a Learn area (D7).
- Whether professional mode should allow skipping stages entirely (default: no; checks still apply).
