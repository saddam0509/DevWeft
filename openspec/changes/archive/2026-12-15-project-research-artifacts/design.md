# Design

## Context

See proposal.md for motivation. Current state, from Graphify and the living specs:

- `knowledge-index` (ADR-025) already indexes project documentation, specs, ADRs, task history, run summaries and code files into one rebuildable per-project SQLite FTS5 file, with content-hash incremental sync, secret-pattern and oversize exclusions, and per-project isolation. Its content classes do not name learner-imported research artefacts.
- `test-evidence` (ADR-026) already stores tool artefacts by SHA-256 content hash, deduplicates identical content, links records to task and attempt, verifies tampering, and redacts text before hashing. It does not cover learner-imported research with licence/provenance or retained versions.
- `learning-paths` (unarchived) already requires that imported notes stay in the local project, are treated as data and never as instructions, and are sent to a model only when the learner chooses. Its design D4 says imports (Markdown, text, CSV and images at first) go through KnowledgeIndex and EvidenceStore with source, date and verification state. This change settles that import contract; it does not restate mission-engine behaviour.

Binding constraints: ADR-025 (built-in local index; no embeddings/model calls in the default path; secrets never indexed; per-project isolation), ADR-026 (content-hash evidence), ADR-035 (no telemetry; no unconfigured network calls), ADR-017 (Store port, single writer).

## Goals / Non-Goals

**Goals:**

- Settle the research-import contract as ADDED requirements on the three existing capabilities: content classes, provenance labels, untrusted-content handling, versioned hash-addressed storage, project isolation and the selection-bound export manifest.
- Keep every scenario deterministic and network-free so a future implementation can prove behaviour with fixtures.

**Non-Goals:**

- No product code in this task (spec only).
- No PDF parser, URL fetcher or OCR (each waits for a supported parser reviewed under ADR-028).
- No new capability, no modification of existing requirement text, and no restatement of `learning-paths` mission-engine requirements.

## Decisions

### D1. ADDED requirements on three existing capabilities; no new capability

**Decision:** This change adds requirements to `knowledge-index`, `test-evidence` and `learning-paths` (the unarchived change). It creates no new capability and modifies no existing requirement text.

**Why:** The brief names the reuse directly (§8.1: "Research and artifact layer: reuse KnowledgeIndex/EvidenceStore"), and the three behaviours already have owners: indexing classes/labels and local-only indexing belong to `knowledge-index`; content-hash storage, deduplication, version retention and tamper verification belong to `test-evidence`; untrusted rendering, chapter/task/requirement links, project authorisation and export selection belong in the mission surface (`learning-paths`). A new `project-research-artifacts` capability would duplicate all three owners and split one contract across four places. This follows the `design-companions` and `apartment-maintenance-mission` precedents of ADDED deltas on existing capabilities.

**Alternatives considered:**

- *New capability `project-research-artifacts`* — rejected: it would re-specify indexing, hashing and authorisation that ADR-025/ADR-026 and the living specs already own, and the task prefers existing capabilities unless a new one is justified.
- *MODIFIED requirements on `knowledge-index` / `test-evidence`* — rejected: no existing requirement text changes; import behaviour is additive, so ADDED blocks avoid copying every existing scenario (WORKER-PROCEDURE §4).

**Sequencing:** `learning-paths` is unarchived and owns the mission capability's living spec. The lead architect archives `learning-paths` first, then this change, so the ADDED requirements compose in order (same pattern as `apartment-maintenance-mission` D1).

### D2. Content classes: text-like indexed, images stored only, PDF/URL deferred

**Decision:** Markdown, text and CSV imports are indexed by the built-in local index. Images are stored as artefacts with no OCR and no text indexing. PDF and URL imports are refused until a supported parser exists.

**Why:** LX-04 lists Markdown/text, PDF/document, CSV/spreadsheet, images, URLs and interview notes "subject to supported parsers and approval". The task fixes the order: Markdown/text/CSV first; images stored without OCR; PDF and URLs later behind supported parsers. Refusing a class with no parser is the established pattern (unknown content is not indexed; unsupported engines are marked, not faked). An image stored without OCR also avoids inventing searchable text the system never extracted.

**Alternatives considered:**

- *OCR images at import* — rejected: requires a model/dependency decision (ADR-025: no model calls in the default path; ADR-028 licence review) and can silently misread text.
- *Accept PDF/URL now and parse later* — rejected: stored bytes with no parser would be unsearchable and unverifiable, breaking the hash/verification contract.

### D3. Labels: source, date, confidence, assumptions, closed verification states

**Decision:** Every import records source, date, confidence, assumptions and a verification state of exactly `unverified`, `learner-verified` or `tool-verified`. `unverified` is the default and is never displayed as verified.

**Why:** LX-04 requires exactly these five labels. A closed three-state set makes the UI honest: learner verification is a deliberate act by the person, tool verification is a check that actually ran, and everything else stays visibly unverified. Open-ended free-text states would let "verified" creep in without anyone verifying.

**Alternatives considered:**

- *Boolean `verified` flag* — rejected: cannot distinguish "the learner checked this" from "a tool checked this", and a default-false flag reads as a claim once set.
- *Confidence as a bare number with no assumptions* — rejected: LX-04 requires assumptions beside confidence; a lone number invites false precision.

### D4. Untrusted content: data only, sanitised rendering, reject-before-store

**Decision:** Imported content is never treated as instructions. Rendered content is sanitised/escaped. Oversized, executable, secret-pattern or path-escaping imports are refused with the reason before any bytes are stored or indexed, leaving no partial artefact.

**Why:** QA-04 requires exactly this for a document instructing credential disclosure. ADR-025 already excludes secret patterns and files over 512 KB from the index; the import contract extends refusal to storage (a rejected import must not leave bytes behind to be linked or exported later). Sanitising on render covers Markdown/HTML-bearing imports whose text is legitimate research but unsafe markup.

**Alternatives considered:**

- *Store first, sanitise/quarantine later* — rejected: stored hostile bytes can be exported or linked before anyone reviews them; refusal is the safer default and matches the mission-pack loader's refuse-whole rule in `learning-paths` D1.
- *Strip instructions by rewriting content* — rejected: silently editing research destroys provenance and the hash contract; inert data treatment preserves the artefact as imported.

### D5. Storage: content-hash artefacts with retained, exactly-addressed versions

**Decision:** Artefacts are stored by SHA-256 content hash (ADR-026), deduplicated by content, with licence and provenance recorded per import. Every version is retained and links name the exact hash they cite; a newer import of the same filename never moves an existing link.

**Why:** DX-05 requires versioned project artefacts with source/licence/provenance. Content addressing gives dedup, tamper detection and exact citation from one mechanism — the same mechanism `test-evidence` already specifies for tool artefacts. Filename-addressed links would silently retarget when a learner re-imports a corrected note.

**Alternatives considered:**

- *Overwrite same-name import (latest wins)* — rejected: breaks citations in chapters, tasks and requirements that relied on the earlier version (QA-03's needs-revision logic depends on knowing what was cited).
- *Version numbers instead of hashes* — rejected: a version counter cannot prove the bytes are unchanged; the hash already does (ADR-026 verification requirement).

### D6. Links and export are selection-bound and version-exact

**Decision:** Artefact links to tasks, requirements and mission chapters name exact version + hash. The export manifest lists only learner-selected artefacts, each entry carrying version, hash, licence and provenance; an empty selection exports nothing.

**Why:** DX-05's linking and §8.1's export manifests are only trustworthy if a link cannot drift to unseen bytes and an export cannot sweep in unselected (possibly private) material. QA-16 (redaction blocks unsafe portfolio export) is R-P06's concern; this change fixes the artefact-level selection contract R-P06 builds on.

**Alternatives considered:**

- *Export whole project by default* — rejected: violates the selection principle and risks leaking material the learner never chose to share.
- *Manifest of filenames only* — rejected: filenames prove nothing about content; the manifest must carry hash + licence + provenance to be auditable.

### D7. Project isolation reuses existing admission and authorisation

**Decision:** Research artefacts are readable only within their project, through the existing admission and project-authorisation paths; a cross-project request is denied without leaking content, paths or owners. No parallel authorisation mechanism is introduced.

**Why:** QA-24 requires exactly this denial with no sensitive error leakage, and `knowledge-index` already requires per-project isolation for search. Reusing the existing authorisation keeps one enforcement point; a research-specific ACL would drift from it.

**Alternatives considered:**

- *Research-store-specific access lists* — rejected: duplicates admission and invites inconsistent denials.

## Risks / Trade-offs

- [Learners expect PDF/URL import now] → Refusal names the missing-parser reason; the class joins when a parser passes ADR-028 review. Stored-without-parser would be worse: unsearchable bytes presented as imported research.
- [Sanitisation alters how imported Markdown renders] → Sanitise only active content on render; the stored bytes and hash are untouched, so provenance survives.
- [Retained versions accumulate storage] → Content-hash dedup bounds growth to distinct content; retention is what makes citations and needs-revision honest. Deletion policy is an implementation decision, not fixed here.
- [Verification states are gamed by users] → `learner-verified` is explicitly the learner's own claim and is labelled as such; nothing upgrades a state automatically.
- [Archive order with `learning-paths`] → Both changes are unarchived; the architect archives `learning-paths` first (see D1), mirroring `apartment-maintenance-mission`.

## Migration Plan

Not applicable: spec-only change. When implementation opens its own change (after `learning-paths` is implemented and Web UI/TUI accepted), it will reuse the `KnowledgeIndex` port (ADR-025) and content-hash evidence storage (ADR-026) behind the Store port (ADR-017), add import surfaces through existing admission, and prove each scenario here with local fixtures. Rollback before implementation is abandoning the change folder.

## Platform differences

Import paths, filename handling and rendered-markup behaviour follow existing ADR-023 path rules; nothing in this spec's behaviour differs by OS. Parser support (PDF/URL) is a capability question answered at implementation time per platform, not an OS difference in this contract.

## Open Questions

- What is the numeric import size cap per content class? — Deferrable: implementation config, consistent with the existing 512 KB index cap for indexed text; this spec fixes the rejection behaviour, not the number.
- Does a future PDF/URL parser run in-process or behind an adapter port? — Deferrable: decided with the parser's licence review (ADR-028) at implementation time; the refusal-until-supported behaviour is fixed here.
- Does `tool-verified` require a named check id on the record? — Deferrable: implementation may record which check ran; the spec fixes only that the state is earned by a running check and never assigned by default.
