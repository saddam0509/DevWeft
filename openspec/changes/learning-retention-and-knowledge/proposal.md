# Proposal

## Why

The shared runtime (`learning-primitives-and-progress`) gives every pack kind one engine,
one instance lifecycle and evidence-derived progress, and `learning-assessment-portfolio`
adds rubric levels and the redacted local portfolio export. None of them specifies what a
learner keeps *after* the activity: the ecosystem brief §8 asks for a personal technical
knowledge base (EDU-18), optional spaced revision for weak topics (EDU-19), multilingual,
low-bandwidth and accessible learning with Bangla and English first (EDU-22), and
evidence-based milestones and portfolio entries instead of leaderboards (EDU-23). This
change adds that retention layer as ADDED requirements on the same `learning-paths`
capability, without restating the mission engine, the primitives runtime or the assessment
rules it builds on.

## What Changes

- **Personal technical knowledge base (EDU-18).** Learner-owned notes, decisions,
  debugging history, reusable commands and project-linked references live in the Store as
  editable, deletable records — never inside removable pack directories and never
  overwriting pack content. Saving a lesson from an actual error and retrieving it later
  works offline. Every entry carries provenance (origin, project/primitive links,
  timestamps, assistance mode in force).
- **Markdown export (EDU-18).** Knowledge exports as local, learner-editable Markdown
  (with a JSON manifest) through the same selected-only, redacted path as the portfolio
  export; provenance is retained and a detected secret is never exported. No cloud is
  mandatory and nothing uploads.
- **Spaced revision (EDU-19).** Optional, local revision prompts for previously weak
  topics, derived from evidence (failed attempts, `needs-revision` chapters,
  below-`demonstrated` rubric levels) under a learner-controlled cadence. A prompt is a
  meaningful variation of the earlier challenge at comparable difficulty, answered as an
  ordinary attempt. Disabled means no prompts and no background requests; there are no
  streaks, leaderboards or engagement counters.
- **Multilingual and low-bandwidth learning (EDU-22).** Bangla and English first, further
  locales as overlays on stable primitive ids; original technical terms stay, paired with
  glossary entries in the chosen locale. Content is text-first and works offline with no
  mandatory download or account; optional large assets are labelled before any fetch, and
  a locale overlay never re-downloads the base pack.
- **Accessible learning (EDU-22).** Knowledge, revision and locale flows are operable
  keyboard-only with visible focus, screen-reader text for visual steps, state never by
  colour alone, and reduced-motion / no-colour honoured — by reference to the living
  `web-ui` and `tui` specs, adding no new accessibility machinery.
- **Milestones and portfolio entries (EDU-23).** Milestones derive only from verified
  evidence, rubric levels and contribution attribution; simulated, assisted and
  independent origins are labelled separately. Portfolio export reuses the local,
  selected, redacted path with no automatic public sharing and no leaderboard, ranking or
  streak surface.

Out of scope (later changes): product code (this is spec-only); pack envelope and lock
(R-Q01), storage lifecycle (R-Q02), trust boundaries (R-Q03); the mission engine
(`learning-paths`), primitives/instance runtime (`learning-primitives-and-progress`) and
rubric/explain-back/portfolio-export rules (`learning-assessment-portfolio`) — all
referenced, never restated; pack contents for the three learning scales, debug/failure
labs and playgrounds (R-Q08A/B/D); educator workspace, team projects and career paths
(EDU-15/EDU-16/EDU-26); registry, hosting and publishing (OA-29/OA-31/OA-35/OA-36);
runtime packaging and disk budgets (OA-30/OA-34); playground/lab third-party runtimes
(OA-33, decided 2026-12-14 — R-Q08D).

## Capabilities

### New Capabilities

- None. This change extends the capability created by the unarchived `learning-paths`
  change, following the precedent of its three sibling changes.

### Modified Capabilities

- `learning-paths`: adds the retention layer — personal knowledge base with provenance
  and Markdown export, optional spaced revision, Bangla/English-first locales with a
  glossary, low-bandwidth/offline and accessible learning, and evidence-based milestones
  and portfolio entries — as ADDED requirements. It does not restate or change the
  mission-engine, primitives-runtime or assessment requirements already specified by the
  sibling changes.

## Impact

- **Code (later apply, not this spec):** learner-owned knowledge/revision records via a
  forward-only Store migration (ADR-017) beside the instance tables of
  `learning-primitives-and-progress`; retrieval through the existing `KnowledgeIndex` port
  and Learn presentation (`learning-support`); export through the existing shared
  redactor path; mentor-generated variations, if ever offered, only through
  `models.eligible()` (ADR-021). This change creates no code.
- **No new dependency** (ADR-028): records are JSON in the Store, export is Markdown/JSON
  written locally, and locale overlays reuse the R-Q01 `locale` pack kind.
- **No network by default, no paid services, no publishing, no telemetry** (ADR-021,
  ADR-035): revision derivation is local and deterministic; exports are local files.

## Traceability

- **PRD:** DW-026 (interactive learning paths — extended with the retention layer),
  DW-025 (design and specialist integrations, where variations reference host-reviewed
  operations), DW-021 (student accessibility / free-first), DW-022 (professional quality /
  audit trail for provenance and milestones), DW-023 (privacy; no credentials exported).
- **ADRs:** ADR-013 (modular reuse — one engine, existing ports), ADR-017 (durable Store),
  ADR-019 / ADR-020 (Web UI / TUI accessibility surfaces), ADR-021 (free-only eligibility,
  unknown fails closed), ADR-028 (no unreviewed dependency). Relies on ADR-026 (evidence)
  and ADR-035 (no telemetry) as implemented.
- **Brief:** §7 (runtime this layer runs on), §7.1 (learner-owned state, export, reset),
  §7.2 (assistance modes recorded per attempt); EDU-18, EDU-19, EDU-22, EDU-23; acceptance
  ids AC-15, AC-30, AC-31, AC-32, and AC-42 (evidence-linked artefact trail) where
  applicable.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** student preset first run
  (learning layer on); minimum end-to-end acceptance (evidence-checked completion).

## Sequencing and approvals

- **Sequence:** specify now; implement after `learning-paths`,
  `learning-primitives-and-progress` and `learning-assessment-portfolio` are implemented
  (Phase P/Q sequencing in `docs/planning/LEARNING-EXPANSION-PLAN.md` §3a). Archive order
  on the shared capability: `learning-paths`, then `learning-primitives-and-progress`,
  then `learning-assessment-portfolio`, then this change.
- **Owner:** no approval is required for this spec-only change. OA-33 was decided by the
  owner on 2026-12-14 (groups A–D below) and is recorded as decided, not open. The other
  OA-29..OA-36 items the spec cannot settle are recorded as open decisions in design.md
  and decided there, not here. Future builds still need: runtime packaging and disk
  budgets (OA-30/OA-34), registry/hosting/signing (OA-29/OA-31/OA-35) and content
  licences (OA-36). Group A tools (Pyodide, Blockly, JupyterLite) may be built only as
  optional packs fetched when a profile needs them and passing the licence gate (R-N19);
  group B stays detect-only, group C sandbox-only, group D refused.

## Out of scope

- Product code (knowledge records, revision scheduling, locale/glossary rendering,
  milestone derivation, export writer).
- Mission chapters and flagship content (`learning-paths`,
  `apartment-maintenance-mission`); primitives, instance lifecycle and assistance levels
  (`learning-primitives-and-progress`); rubric levels, explain-back and the export rules
  themselves (`learning-assessment-portfolio`).
- The three learning scales, debug/failure labs and playgrounds (R-Q08A/B/D; OA-33 groups
  A–D as decided 2026-12-14 govern those runtimes, specified in R-Q08D);
  educator workspace and team learning (EDU-15/EDU-16); career/interview paths (EDU-26).
- Certificates, accreditation, leaderboards, streaks, telemetry and public sharing of
  learner state.
