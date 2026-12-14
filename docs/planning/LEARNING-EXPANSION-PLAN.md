# Learning, design and zero-cost product expansion: reconciliation plan

**Date:** 2026-12-14. **Lead architect:** Claude, lease epoch 14. **Baseline:** `docs/foundation`. The specs were merged at `ff9cff5`; this plan was written on top of that.
**Input:** the owner's brief, [LEARNING-DESIGN-PRODUCT-EXPERIENCE](../requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md) v1.0. This document is the brief's "first architect deliverables" (§0): overlap report, decisions, OpenSpec change plan, roadmap placement, owner actions, website/README inventory and next tasks.

## 1. Baseline and overlap

| Brief area | Already in DevWeft (living spec or code) | Status | What is new |
|---|---|---|---|
| Learning layer (LX-01, LX-08, LX-17) | `learning-support`: student preset, explanations from eligible models only, labelled records, non-model aids, Git command equivalents, debugging checklist, free-first ordering, Web UI + TUI | Implemented and archived | Missions, chapters, mentor hint levels, Learn/Build/Engineer presets |
| Mission core (LX-02, LX-03, LX-05..LX-07, LX-09..LX-11) | none | New | `learning-paths` change (revised to the brief) |
| Research import (LX-04, DX-05) | `knowledge-index` (BM25, secrets never indexed, oversize skipped, per-project isolation), `test-evidence` (hash-addressed, redacted) | Implemented | Import of user documents with source/date/verification labels; PDF and images later |
| Design tools (DX-01..DX-07) | `specialist-integrations` framework (approval and digest gate, eligibility, evidence); Mermaid rendered by the Web UI (`packages/web/src/mermaid.ts`) | Framework implemented | `design-companions` change (revised to the brief) |
| Free LLM governance (§6.3) | `provider-eligibility`, `provider-catalogue`, reviewed overlay, unknown-is-paid | Implemented | FreeLLMAPI evaluation only (see §2) |
| Free resource catalogue (FR-01..FR-06) | Model catalogue only | New | `free-resource-catalogue` change |
| Assessment and portfolio (LX-14) | Evidence store | Partial | `learning-assessment-portfolio` change |
| BYOP, simulations, specialist packs (LX-12, LX-13, LX-16, LX-18) | none | New, later | Workstream H changes |
| Website (WEB-01..WEB-08) | `website` living spec; `website-v2-story` change (story IA, real recordings, gated on Web UI + TUI acceptance) | Spec merged, not built | Extend `website-v2-story` with a Learn/Missions chapter and the browser-only apartment demo; no second change |
| README (§11) | Root README with verified status, quick start, safety and limits | Current, text-only | Redesign: brief §11 order, real screenshots, Mermaid, `<details>` |

Nothing in the brief replaces an existing capability. The brief's DW-025 and DW-026 are extended, not duplicated (PRD updated). No new PRD id is needed: the resource catalogue traces to DW-005 and DW-023, as the brief itself does (FR-01..FR-06).

## 2. Decisions taken under the mandate

1. **Flagship data store.** On 2026-12-14 the owner chose "Web app + Sheets/Drive". The later brief (§4.4) says Drive is backup only and not the live database. It also requires backend-enforced role access (AM-02), which a shared spreadsheet cannot give. The plan follows the brief:
   - The required route is local-first: a PWA plus a local server with SQLite.
   - Hosting is optional: static hosting plus a reviewed backend.
   - Google Drive holds encrypted backups.
   - Google Sheets is an optional committee-report export.
   - This is recorded for the owner in OA-27.
2. **Naming.** The working label is "Learn", with "Missions" as the learning projects and "A Better Place to Live" as the flagship (`apartment-maintenance-001`). OA-27 covers placement in the navigation.
3. **Change names.** The brief allows existing changes to be reused. `learning-paths` covers workstream C: the brief's `interactive-mission-workflow` and `guided-ai-mentor`. `design-companions` covers the design half of workstream B: `optional-design-integration`.
4. **Mission manifest format.** JSON, not YAML, so that no dependency is added. The owner confirmed this on 2026-12-14. It also covers pack manifests in the [ecosystem brief](../requirements/MODULAR-LEARNING-COMMUNITY-ECOSYSTEM.md): that brief's §3.2 `pack.yaml` example is superseded by `pack.json`.
5. **FreeLLMAPI.** Evaluation only. Upstream positions it for personal experimentation. It is never added to free-only routing until its per-request eligibility and no-paid-fallback are proven (brief §6.3). The owner's OmniRoute, DSH and OpenCode configuration is not touched.
6. **OpenDesign.**
   - Optional adapter or export handoff only.
   - Never run its global-config installer.
   - No embedding and no fork.
   - Owner-approved install for a bounded proof of concept: OA-28.

## 3. OpenSpec change plan and roadmap placement

The workstream letters follow the brief (§12). Programme ids are in [MASTER-PROGRAMME](MASTER-PROGRAMME.md). Phase P covers learning and design. Implementation of every P item waits for owner acceptance of the Web UI and TUI, as the owner decided on 2026-12-14. The specs themselves can proceed now.

| Id | Workstream | OpenSpec change | State | Depends on |
|---|---|---|---|---|
| R-P01 | B design | `design-companions` | Spec merged, revised to the brief | UI acceptance; OA-28 for the PoC |
| R-P02 | C mission core | `learning-paths` | Spec merged, revised to the brief | UI acceptance; OA-27 |
| R-P03 | B research | `project-research-artifacts` | To specify | R-P02 |
| R-P04 | D resources | `free-resource-catalogue` | To specify | none (spec); UI acceptance (build) |
| R-P05 | E flagship slice | `apartment-maintenance-mission`: reference solution, AM-01..AM-10, restore test | To specify | R-P02 |
| R-P06 | F delivery | `learning-assessment-portfolio` (rubric levels, explain-back, redacted export) | To specify | R-P02, R-P05 |
| R-P07 | G website | Extend `website-v2-story` (Learn/Missions chapter, browser-only apartment demo, labelled "Illustrative learning demo") | Amend spec | R-J05 gate |
| R-P08 | G README | Docs only (exempt from OpenSpec under AGENTS.md); brief §11 | Ready after R-N11 review (real TUI screenshots) | R-N10, R-N11 |
| R-P09 | H expansion | `bring-your-own-problem`, `mission-simulations`, then track missions in owner order: MCP + AI feature, hosting + networking, testing + CI, security | Later | R-P05 pilot |

Existing release gates (R-K20 clean Ubuntu E2E, owner acceptance, macOS/Windows evidence OA-25) are unchanged. None of the P items gates release 0.1.

## 3a. Phase Q: modular packs and community ecosystem

Source: [ecosystem brief](../requirements/MODULAR-LEARNING-COMMUNITY-ECOSYSTEM.md). Rows R-Q01..R-Q09 in [MASTER-PROGRAMME](MASTER-PROGRAMME.md).

- Specs first, for items needing no owner decision: R-Q01 manifest, R-Q02 storage lifecycle, R-Q03 trust boundaries, R-Q04 learning primitives.
- Manifests are JSON (`pack.json`), owner decision 2026-12-14. No new dependency without the owner.
- Builds start after the Web UI and TUI are accepted. The pack foundation (R-Q01..R-Q03) is built before further Phase P features, as the brief's §12 orders it.
- Registry, signing, hosting, profiles and community publishing wait on OA-29..OA-36.

## 4. Owner actions

- **OA-27:**
  - Learn area placement: either amend ADR-041 to add a ninth area, or place it under Knowledge (the default).
  - Approve the flagship story text.
  - Note the data-store reconciliation in §2.1.
- **OA-28:** approve a local install of OpenDesign at a pinned release, for a bounded project-scoped proof of concept (brief §6.2; ADR-028 install boundary).
- **Unchanged:**
  - Website publication.
  - Hosting or cloud accounts for any hosted pilot.
  - Protected `main`.

## 5. Website and README content inventory

**Website (into `website-v2-story`; built after UI acceptance):**
- The three-path selector: Learn, Build, Engineer.
- A Learn/Missions chapter (`#/learn`).
- The browser-only apartment demo: chat → problems → MVP scope → sample OpenSpec → architecture → test evidence. It is deterministic, makes no network calls and is labelled as a demonstration.
- A design and integrations section, honest about which tools are available and which are planned.
- A resource-plan explainer with a review date.
- The hero copy from brief §10.1, subject to evidence.
- Claims must be qualified: never "unlimited AI", "free forever", "one click to production" or "works on every OS".

**README (R-P08):**
- Follow the brief §11.1 order.
- Keep every verified quick-start step, limit and safety line.
- Add real Control Center and Mission Control screenshots, captured from a scratch home with synthetic data.
- Add a Mermaid architecture diagram with a text fallback.
- Add a `<details>` mission teaser labelled "Planned learning experience".
- Add a feature matrix: supported, optional, experimental or planned.
- No placeholder text, no decorative badges and no links to `main`.

## 6. Next eligible tasks

1. R-N10 and R-N11 reviews (in flight), then R-K20.
2. R-P08 README redesign: delegate after the R-N11 review closes.
3. Specify R-P04 `free-resource-catalogue` and R-P05 `apartment-maintenance-mission`. These are spec-only, so they can run while UI acceptance is pending.
4. Amend `website-v2-story` for R-P07.
