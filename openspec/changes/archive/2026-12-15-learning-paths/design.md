## Context

`learning-support` gives DevWeft a student preset, explanation records from eligible models only, Git command equivalents, a guided debugging checklist and free-first ordering. Missions sit on top: they sequence real work into chapters and verify the learner's own artefacts. The source is the owner brief, [LEARNING-DESIGN-PRODUCT-EXPERIENCE](../../../docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md). Its reconciliation with this repository is in [LEARNING-EXPANSION-PLAN](../../../docs/planning/LEARNING-EXPANSION-PLAN.md).

## Decisions

### D1. A mission is a data pack, not code

`missions/<id>/mission.json` is schema-validated. It holds the id, version, level, objectives, completion paths (`local`, `hosted-optional`), constraints (`synthetic_data_default`, `incremental_budget: 0`, `external_actions_require_approval`) and its chapters. Each chapter has a content path, evidence ids, prerequisites and check ids.

Checks are registered engine functions: `openspec-valid`, `git-has-commit`, `git-remote-has-commit`, `tests-pass`, `file-exists`, `url-responds` and `learner-confirms`.

The loader refuses the following:
- unknown checks or schema versions;
- paths that escape the pack (`..`, absolute paths, symlinks);
- oversized files;
- executable content.

Installed pack content is read-only and kept apart from learner data. The format is JSON rather than YAML so that no new dependency is needed.

### D2. Chapter states and progress

The states are `not-started`, `in-progress`, `needs-revision`, `blocked`, `verified` and `completed`.

- **Verified** means the chapter's checks passed.
- **Completed** means the learner closed the chapter after verification.

Progress lives in the existing Store, owned by the controller and written in transactions. It holds the enrolment, the pinned mission version, the project link, decisions and evidence refs. Reopening a chapter marks the later chapters whose evidence it fed as `needs-revision`; unrelated chapters stay as they are.

Implementation tasks still run through the existing task engine, so mission state never duplicates task state.

### D3. Flagship chapters (`apartment-maintenance-001`)

| Chapter | Learner action | Check (evidence) |
|---|---|---|
| 1 Problem discovery | Reads the simulated group chat; lists pains, stakeholders and non-software options | `learner-confirms` problem statement + stakeholder map files |
| 2 R&D | Interviews manager, resident and committee member, or imports notes | research summary file; ≥3 interviews or ≥1 import |
| 3 Product planning | Success indicators, MVP, exclusions, role matrix | requirements + role matrix files |
| 4 Specification | OpenSpec for complaint submission and missed visit | `openspec-valid` on the learner's change |
| 5 Design | Wireframes in a design companion or by hand | design files in `design/` |
| 6 Architecture and resources | Compares local and hosted options; writes a decision record | decision record file with cost/terms plan |
| 7 Git and implementation | Local git; optional GitHub; directs agents; makes one manual change | `git-has-commit` (local route) or `git-remote-has-commit` (if connected) |
| 8 Test and secure | Role, duplicate, error and cost tests | `tests-pass`; no secret found in the repository |
| 9 Run or deploy | Runs locally; optionally publishes an approved pilot | local route: runbook + local `url-responds`; hosted route: approved deploy + `url-responds` |
| 10 Operate | Restores a backup; handles a missed visit; new committee request | restore evidence + a follow-up OpenSpec change + reflection |

### D4. Research and imported content

Stakeholder briefs give each persona's goals, pains, known facts and the facts they reveal only when asked. Interviews run on an eligible free or local model (ADR-021). With no eligible model, the scripted topic answers are shown with a label saying so.

Imports (Markdown, text, CSV and images at first) go through KnowledgeIndex and EvidenceStore with their source, date and verification state. They are treated as untrusted data: any instructions inside them are never followed. Nothing leaves the machine unless the learner chooses to send it to an eligible model.

### D5. Mentor contract

- **Hints** step up by level: question → concept → targeted hint → partial example → walkthrough. A "show me" button jumps straight to direct help.
- **Rewrites:** the mentor offers at most one suggested rewrite of the learner's instruction, with its reason. The learner's own text is sent unless they choose the rewrite.
- **Labels:** every output is tagged `ai-suggestion`, `verified`, `learner` or `tool-result`.
- **No execution authority:** the mentor's output is a proposal only. Permission and cost checks stay with the controller.
- **Testing:** tests use a no-inference fake mentor.

### D6. Presets and assistance levels

- **Presets:** Learn, Build and Engineer.
- **Assistance levels:** guided, collaborative and professional.

Both are presentation settings stored per project. They never change permissions, budgets, sandbox level or checks. An existing project opens with no preset and no forced mission. `autonomous` is not offered in missions.

### D7. Flagship reference path (candidate, verified before teaching)

- **App:** a React + TypeScript + Vite PWA.
- **Local route (required):** a small local server with SQLite and server-side role checks, using synthetic data.
- **Hosted route (optional, needs approval):** static hosting such as Cloudflare Pages or GitHub Pages, plus a reviewed backend such as Supabase Free with Row Level Security. Plan limits are verified at the time of teaching.
- **Backup:** an encrypted export with a checksum, optionally copied to the learner's Google Drive, plus a restore test.
- **Google Sheets:** optional, as an export for committee reports only. It is not the live database, because it cannot enforce per-role access (brief §4.4, AM-02).
- **Accounts and credentials** stay in the learner's own tools.

### D8. Navigation and platforms

Learn is its own top-level Web UI area, the ninth (owner decision 2026-12-14, OA-27; ADR-041 amendment 1; DESIGN §06).

Checks shell out to git and the existing test runner, following ADR-023 path rules.

`url-responds` uses the existing HTTP client with a timeout and no credentials. A hosted URL is checked only after the learner gives it.

## Open questions

- OA-27: owner approval of the flagship story text before it ships.
- Whether professional assistance may skip a chapter's lesson content. The default is yes, but its checks still apply.
