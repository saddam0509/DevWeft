# Tasks

Implementation is deferred until `learning-paths` is implemented and Web UI/TUI are owner-accepted (plan R-P03: spec now, build later). Tasks 1.x are this spec change; tasks 2.x+ are the future implementation change and must not start from this change's archive alone — each needs its own approved proposal if scope grows.

## 1. Specification (this change)

- [x] 1.1 Create proposal.md with traceability (DW-013/015/023/025/026, ADR-025/026/035, brief LX-04/DX-05/§8.1/QA-04/QA-24, issue none yet) — verified by `openspec validate project-research-artifacts --strict`
- [x] 1.2 Write ADDED delta specs: `knowledge-index` (import content classes, labels/verification states, local-only indexing, reject-before-index), `test-evidence` (content-hash storage with licence/provenance, retained exact versions, reject-stores-nothing), `learning-paths` (untrusted sanitised rendering, version-exact links, project isolation, selection-bound export manifest) — verified by `openspec validate project-research-artifacts --strict`
- [x] 1.3 Write design.md settling D1–D7 (no new capability, content-class order, closed verification states, untrusted handling, hash-addressed retained versions, selection-bound export, reused authorisation) — verified by review against living specs `knowledge-index`, `test-evidence` and the unarchived `learning-paths`
- [x] 1.4 Run `openspec validate project-research-artifacts --strict` and `openspec validate --all --strict` — both pass clean
- [ ] 1.5 Lead architect reviews the change, archives `learning-paths` first then this change (design D1 sequencing), then updates PROJECT-STATUS.md and SESSION-HANDOVER.md (architect-owned files; worker does not edit them)

## 2. Import and indexing (future implementation change)

- [x] 2.1 Wire Markdown/text/CSV research imports into the existing `KnowledgeIndex` path with import labels (source, date, confidence, assumptions, verification state) — verify with co-located `*.test.ts` covering every `knowledge-index` delta scenario, including the image-without-OCR and PDF/URL-refusal scenarios, no network (R-P03b 7e1c5e14: `research.ts` + `importResearch`/`readArtefact`/`setVerification` on the port; `research.test.ts` 19/19)
- [x] 2.2 Store images as artefacts without OCR or text indexing — verify with a test asserting the image is retrievable as an artefact and its embedded text returns no search result (R-P03b 7e1c5e14: hash-keyed byte store under the project data dir, no `words` row; `research.test.ts`)

## 3. Artefact storage and links (future implementation change)

- [x] 3.1 Store research artefacts by SHA-256 content hash with licence/provenance, dedup identical content, retain every version addressable by exact hash — verify with evidence-store tests for the `test-evidence` delta scenarios (hash, dedup, pinned links, tamper mismatch) (R-P03c aa7f4dfd: `research-hashstore.test.ts` 13/13 — licence required at import and returned with hash/provenance; identical content = one `<hash>` file with both provenance records; changed re-import keeps the pinned first version addressable by exact hash; legacy path-keyed ledger migrates keeping recorded versions; tampered bytes report `tampered` with the actual hash and `readArtefact` refuses them; unknown/other-project hashes report `missing`)
- [x] 3.2 Enforce reject-before-store for oversized, executable, secret-pattern and path-escaping imports — verify with tests asserting no artefact bytes, version or index row exists after each refusal (R-P03c aa7f4dfd: `research-hashstore.test.ts` — each refusal asserts the would-be `<hash>` file absent, artefact dir empty, hash reads/verifies missing, marker returns no search row; includes symlink-escape case; refusal after a successful import leaves the stored artefact untouched)
- [x] 3.3 Link artefacts by exact version/hash to tasks, requirements and mission chapters — verify with tests that a chapter lists exactly its linked artefacts and never an unlinked one (R-P03d 793714fa: `linkArtefact`/`artefactsFor` on the KnowledgeIndex port + `research_links` table in the per-project index file; `research-links.test.ts` 11/11 — chapter lists exactly its linked artefacts with exact version/hash, licence and verification state and never an unlinked one; task/requirement/chapter targets; links stay pinned after a changed re-import; exact-hash-only (paths, unknown and malformed hashes refused, no link created); blank/unknown targets refused; per-project isolation; listing follows verification changes; links survive restart. Pre-existing unrelated failures on base ce67fe8: 2 TUI suites fail and TUI lint errors — unchanged by this task)

## 4. Isolation and export (future implementation change)

- [x] 4.1 Enforce per-project reads through existing admission/project authorisation with leak-free denial — verify with tests for the QA-24 scenarios (cross-project read denied, cross-project search empty) (R-P03e 57d1b8ad: `research-admission.test.ts` 8/8 — cross-project artefact read returns null and cross-project verify returns the plain `missing` shape even when B's bytes are tampered (no `tampered`/`actualHash` oracle); cross-project search is empty and names nothing of project B; cross-project link/verification/import refusals leak no content, path, labels, licence or hash and create nothing; unknown-project probes touch no store on disk (fixed: `search()` now returns `[]` for unknown projects without creating an index dir); identical content in two projects lives in two separate per-project stores)
- [ ] 4.2 Build the selection-bound export manifest (exact version, hash, licence, provenance per selected artefact; empty selection exports nothing) — verify with tests for the `learning-paths` delta export scenarios

## 5. Verification (future implementation change)

- [ ] 5.1 Run `npm run check`, `openspec validate <change> --strict` and `openspec validate --all --strict` — all clean, summary lines recorded in that change's tasks.md
- [ ] 5.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect-owned step at integration)

## Workflow follow-up

- Archive `learning-paths` before this change after lead-architect review (design D1); implementation opens a new change after `learning-paths` is implemented and Web UI/TUI are owner-accepted.
- Verify the archived main specs for `knowledge-index`, `test-evidence` and `learning-paths` carry these ADDED requirements, then rerun `openspec validate --all --strict`.
