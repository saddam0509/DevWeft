## Why

The owner (2026-12-14) wants DevWeft to teach people to build real software with AI the way real work happens, "not like a book but in an interactive way". The model case: residents of a multi-storey apartment report repairs in a WhatsApp group, the building manager loses track, technicians do not show up, payments are forgotten and the committee is unhappy. A university student builds a useful app at no extra service cost.

The owner's product brief ([LEARNING-DESIGN-PRODUCT-EXPERIENCE](../../../docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md), §1–§4, §8, §13) sets the boundaries: learning is embedded in the real engineering workflow, progress is evidence-based, a local-only learner can complete, AI is a mentor rather than an authority, and professionals are never forced through lessons.

DevWeft already has a learning layer (`learning-support`). This change adds the mission core: workstream C of the brief (`interactive-mission-workflow` and `guided-ai-mentor`), plus the flagship mission's story and chapters. The flagship's reference solution and its AM-01..AM-10 acceptance suite are a later change (`apartment-maintenance-mission`, workstream E).

## What Changes

- **Missions as data.** A mission is a versioned first-party pack (`missions/<id>/mission.json` plus Markdown chapters, story fixtures and rubrics). It can only name registered checks; it cannot grant permissions or run code.
- **Chapter progress on real evidence.** The states are `not-started`, `in-progress`, `needs-revision`, `blocked`, `verified` and `completed`. Progress is controller-owned, survives restarts, and revising an earlier decision flags the downstream evidence it affects.
- **Local completion is always possible.** Hosting, GitHub and cloud accounts are optional, and deployment needs explicit approval. Local and hosted completion carry distinct labels.
- **Research.** The learner interviews simulated stakeholders through an eligible free or local model, or through labelled scripted answers. Imported notes and documents are untrusted data and stay local.
- **Mentor contract.** Hints are graduated (question → concept → targeted hint → partial example → walkthrough), and direct help is available on request. The learner's instruction is sent as written unless they pick the one suggested rewrite. AI suggestions, verified facts, learner input and tool results are labelled apart. The mentor never executes anything.
- **Presets.** The Learn, Build and Engineer presets and the guided, collaborative and professional assistance levels change presentation only, never permissions, costs or checks.
- **Offline and quota resilience.** Bundled chapters, fixtures and progress work with no network and no AI.
- **Flagship mission `apartment-maintenance-001`, "A Better Place to Live".** It uses synthetic residents and messages, has ten chapters, and treats a local-first PWA as the reference path. Google Drive is used for backup only.
- **Surfaces.** The Learn area (its own top-level area, owner decision 2026-12-14) holds missions in the Web UI, with a mission view in the TUI.

## Capabilities

### New Capabilities

- `learning-paths`: the mission pack format, chapter progress, research stage, mentor contract, presets, offline behaviour and the flagship mission.

## Impact

- **Code:**
  - packages/devweft: mission loader, registered checks, progress in the existing Store, API routes through existing admission.
  - packages/web: Learn view.
  - packages/devweft/src/tui: mission view.
  - `missions/apartment-maintenance/`.
- **No new dependency.** Mission manifests are JSON, so no YAML parser is needed. Checks reuse OpenSpec validation, git, the test runner, catalogue eligibility, KnowledgeIndex and EvidenceStore.
- **Navigation:** OA-27 (ADR-041).

## Traceability

- **PRD:** DW-026 (extended), DW-021, DW-022, DW-023, DW-013.
- **ADRs:** ADR-021, ADR-025, ADR-026, ADR-028, ADR-035, ADR-036, ADR-041.
- **Brief:** LX-01..LX-11, LX-17; QA-01, QA-02, QA-03, QA-04, QA-05, QA-08, QA-09, QA-12, QA-15, QA-19.
- **Related specs:** learning-support, specialist-integrations, provider-eligibility, knowledge-index, test-evidence.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** student preset first run.

## Sequencing and approvals

- **Sequence (owner decision 2026-12-14):** specify now; implement after the Web UI and TUI are owner-accepted.
- **Owner:**
  - OA-27: Learn area placement, and approval of the flagship story text.
  - Any new dependency.

## Out of scope

- The flagship reference solution and AM-01..AM-10 tests (`apartment-maintenance-mission`).
- Bring-your-own-problem, fault simulations, assessment rubrics and portfolio export (workstreams F and H).
- The free resource catalogue (D).
- Website and README (G).
- DevWeft holding the learner's Google, GitHub or hosting credentials.
- Certificates, leaderboards and telemetry.
- Paid model use.
