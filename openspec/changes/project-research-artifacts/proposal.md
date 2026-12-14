# Proposal

## Why

Learners and professionals need to bring their own research into a project — interview notes, Markdown, text and CSV documents, images — and have DevWeft keep it findable, citable and honest about where it came from and whether anyone verified it. Today the knowledge index covers project files and the evidence store covers tool-produced checks, but neither specifies learner-imported research artefacts: their provenance, verification state, untrusted-content handling, project isolation or export. This change specifies that research artefact layer now (spec only); implementation follows the `learning-paths` mission core.

## What Changes

- **Imports by content class.** Markdown, text and CSV imports are indexed like other project documents. Images are stored as artefacts without OCR and are not text-indexed. PDF and URL imports are deferred until a supported parser exists. Nothing is indexed remotely by default (brief §3 LX-04, §8.1).
- **Import labels.** Every import records its source, date, confidence, assumptions and verification state (`unverified`, `learner-verified`, `tool-verified`).
- **Untrusted content (QA-04).** Imported content is data, never instructions; it is sanitised when rendered; oversized, executable, secret-pattern or path-escaping files are rejected before storage or indexing.
- **Versioned references (DX-05).** Each artefact is stored by content hash with licence and provenance, and is linkable — by exact version and hash — to tasks, requirements and mission chapters.
- **Project isolation (QA-24).** One project's artefacts are never readable from another project.
- **Export manifest.** An export lists only the artefacts the learner selects, each entry carrying hash, version, licence and provenance.

## Capabilities

### New Capabilities

- None. See design.md D1 for why no new capability is created.

### Modified Capabilities

- `knowledge-index`: ADDED requirements for research-import content classes, import labels and verification states, and local-only indexing. Existing requirements (content classes, secrets exclusions, sync, isolation) are unchanged.
- `test-evidence`: ADDED requirements for content-hash artefact storage with licence/provenance, retained versions, and rejection of unsafe or oversized imports. Existing evidence requirements are unchanged.
- `learning-paths` (unarchived change; read `openspec/changes/learning-paths/` first): ADDED requirements for untrusted rendering, versioned links to tasks/requirements/mission chapters, project isolation of research artefacts, and the selection-bound export manifest. The capability's living spec is created by `learning-paths`; this change adds to it and does not restate its requirements.

## Impact

- Spec only in this task: `openspec/changes/project-research-artifacts/**`. No product code, no dependency, no API change yet.
- Future implementation (later change, after `learning-paths` is implemented and Web UI/TUI accepted) would reuse the existing `KnowledgeIndex` (ADR-025) and evidence content-hash storage (ADR-026) behind the Store port; exact modules are listed in tasks.md as deferred implementation tasks.
- No breaking changes. Existing index, evidence and mission behaviour is unchanged.

## Traceability

- **PRD:** DW-013, DW-015, DW-023, DW-025, DW-026.
- **ADRs:** ADR-025 (knowledge backend), ADR-026 (evidence), ADR-035 (no telemetry); ADR-017 (Store port) reused by reference.
- **Source requirements:** owner brief `docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md` §3 LX-04, §6.1 DX-05, §8.1 ("Research and artifact layer"), QA-04, QA-24.
- **Plan:** `docs/planning/LEARNING-EXPANSION-PLAN.md` §3 row R-P03; `docs/planning/MASTER-PROGRAMME.md` row R-P03.
- **Related specs:** `learning-paths` (unarchived), `knowledge-index`, `test-evidence`.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** none directly (spec only; acceptance seeds are brief QA-04 and QA-24).

## Out of scope

- Any product code, UI, CLI command or API endpoint (implementation comes later, after `learning-paths` and Web UI/TUI acceptance).
- PDF parsing, URL fetching and image OCR — each waits for a supported parser reviewed under ADR-028; images are stored as artefacts only.
- Remote indexing or embeddings (ADR-025 keeps optional adapters opt-in and off by default).
- Portfolio/assessment export (R-P06 owns the wider export; this change covers only the artefact selection manifest).
- Mission-engine behaviour already specified by `learning-paths` (packs, chapter gating, mentor, presets, offline).

## Owner approval required

None for this spec. No new dependency, spend, install, ADR change or GitHub setting is introduced. A future implementation change that adds a parser dependency would need its own licence review and approval record (ADR-028).
