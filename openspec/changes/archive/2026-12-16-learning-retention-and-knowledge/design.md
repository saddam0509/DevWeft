# Design

## Context

This change (R-Q08C) adds brief §8's retention layer — EDU-18 (personal technical
knowledge base), EDU-19 (spaced practice), EDU-22 (multilingual, low-bandwidth,
accessible learning) and EDU-23 (meaningful milestones and portfolio) — on top of three
unarchived sibling changes that already settle the engine, the runtime and assessment:

- `learning-paths` — versioned mission packs with registered checks, chapter states
  (`not-started`, `in-progress`, `needs-revision`, `blocked`, `verified`, `completed`),
  mentor contract, presentation-only presets, local/private progress.
- `learning-primitives-and-progress` — shared primitives with stable ids, the instance
  lifecycle (`not-started … archived`), evidence-derived progress, assistance levels
  (`full-guidance`, `practice-with-hints`, `challenge`, `independent`,
  `professional-collaboration`), learner-owned Store rows separate from pack directories,
  and translation overlays keyed by stable id with labelled fallback (AC-30).
- `learning-assessment-portfolio` — rubric levels (`not-evidenced`, `developing`,
  `demonstrated`, `independently-demonstrated`), product-evidence/competency separation,
  explain-back, contribution attribution (learner / AI / tool), and the local, selected,
  redacted Markdown+JSON export that never uploads.

Implemented seams this spec relies on and never replaces: the Store (`node:sqlite`,
ADR-017) with forward-only migrations; the EvidenceStore (ADR-026); the `KnowledgeIndex`
port (ADR-025) with the built-in FTS5 backend behind `knowledge.search` (ADR-017/ADR-025);
`models.eligible()` (ADR-021); the shared redactor; the living `web-ui` accessibility
requirement (landmarks, labelled controls, visible focus, full keyboard operation, state
never by colour alone, `prefers-reduced-motion`) and the `tui` themes/`NO_COLOR`/
reduced-motion requirement (ADR-019/ADR-020/ADR-041); the `locale` pack kind with
`baseId`/`locale` (R-Q01) and the `translation` primitive (brief §7).

Sources: brief §7–§7.2 and §8 rows EDU-18/19/22/23; acceptance ids AC-15, AC-30, AC-31,
AC-32, AC-42; `docs/planning/LEARNING-EXPANSION-PLAN.md` §3a (Phase Q).

## Overlap map — what the siblings already settle

This change **amends** `learning-paths`; it does not duplicate it. Rows marked *settled*
are referenced, never restated.

| Area | Settled by (reference, do not restate) | This change adds |
|---|---|---|
| Pack loading / trust | `learning-paths` (validated packs, registered checks, refuse unsafe); R-Q01 envelope; R-Q03 trust tiers, sandbox floor, no pack code execution | Nothing: knowledge and revision records are learner-owned data, never pack content, and execute nothing |
| Locales mechanism | `learning-primitives-and-progress`: translation overlays key on stable ids, labelled per-primitive fallback, switching keeps ids/progress/rubric, no duplicate base (AC-30); R-Q01 `locale` kind | The retention-level contract: Bangla/English first as the supported set, glossary with original technical terms kept, heavier-assets labelling, offline-text rule |
| Progress & evidence | `learning-primitives-and-progress`: progress from defined evidence only; learner rows in the Store survive remove/reinstall, restart, relocation (AC-13) | Knowledge entries and revision prompts as further learner-owned rows with the same survival rules; weakness signals derived from settled evidence states |
| Assessment & portfolio | `learning-assessment-portfolio`: rubric levels, explain-back, attribution, selected/redacted local export, never uploads | Milestones as derived views over settled evidence/levels/attribution; knowledge export reusing the same export path; no new export rules |
| Mentor / assistance | `learning-paths` mentor contract; `learning-primitives` assistance levels incl. honest `independent`; eligible-only inference (ADR-021) | Variations are authored host-reviewed content or, if generated, eligible-only and labelled; at `independent` no generation, no prompt pressure |
| Search | Living `knowledge-index` / `knowledge-search` specs: per-project FTS5, secrets never indexed, `knowledge.search` scoped to one project, off by default adapters | Knowledge entries are indexed/retrieved through that existing surface; no new search backend, no cross-project retrieval |
| Accessibility | Living `web-ui` accessibility requirement + reduced-motion requirement; living `tui` themes/`NO_COLOR` requirement | Applies them to the new flows by reference and adds only the learning-specific content rules (text alternative for visual steps already required by the playground primitive) |

## Goals / Non-Goals

**Goals:**

- A learner-owned knowledge base (notes, decisions, debugging history, reusable commands,
  project-linked references) with provenance, offline retrieval, edit/delete controls and
  local Markdown export — EDU-18, AC-31.
- Optional spaced revision for previously weak topics under learner-controlled cadence,
  as meaningful variations with no streaks or dark patterns — EDU-19, AC-32.
- Bangla/English-first multilingual learning over the settled locale mechanism, a
  glossary that keeps original technical terms, text-first low-bandwidth/offline
  behaviour, and accessible operation by reference — EDU-22, AC-30, AC-23 checks.
- Milestones and portfolio entries derived from verified evidence with simulated /
  assisted / independent origins labelled, never leaderboards — EDU-23.

**Non-Goals:**

- No product code and no content in this change (spec only); no restatement of the three
  sibling changes, R-Q01/R-Q03, or the living knowledge/web-ui/tui specs.
- No new search backend, sync service, notification system or cloud account.
- No spaced-repetition algorithm research, no forgetting-curve claims, no numeric
  retention scores; "weak" means the settled evidence states named in D3.
- No certificates, accreditation, leaderboards, streaks, ranks or engagement metrics
  (brief §14; `learning-assessment-portfolio` already forbids numeric scores).
- Educator workspace, team sharing and consent-scoped educator export beyond the local
  export already specified (EDU-15/EDU-16, AC-37 — later waves).

## Decisions

### D1. Delta on `learning-paths`, all ADDED; new capability rejected

Requirements land as ADDED requirements in `specs/learning-paths/spec.md`, following the
three sibling changes. The retention layer is behaviour of the same learning capability
over the same Store and EvidenceStore seams; a separate `learning-retention` capability
would fork the living spec the siblings compose. Archive order on the shared capability:
`learning-paths`, then `learning-primitives-and-progress`, then
`learning-assessment-portfolio`, then this change, so the composed living spec validates.

Alternative considered: a new `knowledge-base` capability beside `knowledge-index`.
Rejected: EDU-18's knowledge base is learner-owned learning state (notes keyed to
instances/primitives, weakness derived from attempts), not project-document indexing;
routing it through the existing `KnowledgeIndex` port (D2) keeps one search surface
without merging the two ownership models.

### D2. Knowledge entries are learner-owned Store rows, retrieved via the settled search port

An entry is `{ id, learnerId/projectRef, kind, title, body, tags?, primitiveRef?,
instanceRef?, projectRef?, origin, assistanceMode, createdAt, updatedAt }` where `kind`
is one of `note`, `decision`, `debugging-history`, `command`, `reference`. Rows live in
learner-owned Store tables (forward-only migration, ADR-017), never inside pack
directories (settled D4 of `learning-primitives-and-progress`), so they survive pack
removal/reinstall and project relocation with the same rules as instance rows (AC-13).
Learner edits create learner-owned drafts keyed by stable primitive id; pack bodies are
never mutated.

Retrieval reuses `KnowledgeIndex`/`knowledge.search` (ADR-025): entries join the
per-project index as a new document kind through the existing port, inheriting per-project
isolation, "secrets never indexed", the 512 KB bound, label-as-data and make-no-model-call
rules from the living specs. No embeddings, no adapter, no cross-project scope is added
here. A note saved from an actual error links the error/check evidence reference and the
assistance mode in force (provenance), so a later reader can tell what was learner-written,
AI-suggested or tool-produced — the same three-way separation as
`learning-assessment-portfolio` attribution.

### D3. "Weak topic" is derived from settled evidence states; revision is a variation, not a repeat

A topic (primitive/chapter/competency) is *weak* exactly when settled state says so:
a `failed-attempt` on its checks, a chapter in `needs-revision`, an instance in
`needs-reassessment`, or a rubric level below `demonstrated` for its competency. No
inferred memory model, no time-in-app or prompt-count signal (settled: progress never
derives from activity counts), and no numeric retention score is produced.

A revision prompt offers a *variation* of the earlier challenge — same learning
objective and comparable difficulty, different surface (names, data, ordering, context)
so the earlier answer cannot simply be replayed. Variations are authored pack content
(`challenge`/`question` primitives with variation seeds) wherever the pack provides them;
model-generated variations, if a later apply offers them, run only through
`models.eligible()` (ADR-021), are labelled model-generated, and never run at assistance
level `independent`. Answering a variation is an ordinary attempt under the instance's
assistance level: it records evidence through the settled path and can lift the weak
state only through the settled derivations (verified primitive, rubric level with linked
evidence). A missed or postponed prompt changes nothing except its own schedule.

### D4. Cadence is a learner setting; off means off

Revision is off by default. The learner sets cadence (interval and a quiet-hours /
max-per-day bound are learner values, never invented defaults presented as fact) and can
pause, postpone or disable it per topic or globally. Disabled ⇒ no prompt is generated,
scheduled or delivered, and no background task or network request runs for revision
(AC-32). Prompts are in-app surfaces (Learn view / TUI notice) surfaced when DevWeft is
open; no OS notification, email or external push is introduced, and no prompt uses loss
language ("you will lose your streak" and equivalents are forbidden shapes: there is no
streak to lose). Scheduling state is a learner-owned Store row, computed locally from
attempt timestamps and the learner's cadence — deterministic and offline.

Alternative considered: SM-2-style ease factors per item. Rejected for this spec: it
introduces numeric learner scores the siblings forbid, and EDU-19's acceptance (AC-32)
needs only learner-controlled local practice for a weak skill. A later change may revisit
scheduling maths with evidence; the observable contract here is cadence control and
evidence-derived weakness.

### D5. Bangla/English first; glossary keeps original technical terms

The supported locale set is `bn` and `en` first (brief EDU-22); further locales are
`locale` packs (R-Q01) over the settled translation mechanism — stable ids, per-primitive
labelled fallback, no duplicate base download, no progress reset (AC-30, settled). This
change adds only the retention-level rules:

- A glossary maps each technical term to its rendering in the chosen locale while always
  showing the original term alongside (learners must still read English documentation and
  code identifiers); a term with no glossary entry shows the original term, never an
  invented translation.
- Localized explanations keep consistent ids and rubric references (AC-30/EDU-22
  acceptance): a challenge checked in English is the same challenge, same rubric, in
  Bangla; only the body changes.
- Machine translation, if ever offered, would be eligible-only inference (ADR-021),
  labelled model-generated, and stored as a learner draft — never written into pack
  content. It is not required by this spec and waits on no OA item; authored overlays are
  the baseline.

Locale ids come from R-Q04's runtime (brief §7 translation primitive); this spec fixes no
list beyond `bn`/`en` first, so adding a locale later is content, not a spec change.

### D6. Low-bandwidth: text first, offline complete, heavy assets labelled before fetch

The deterministic core of every flow here — knowledge read/search/edit, revision prompts
from authored variations, localized text, milestones — works with no network and no
eligible model (settled offline contract). Rules added for retention:

- Content bodies are text (Markdown/JSON); images/diagrams referenced by a primitive are
  optional enhancements with a text alternative (settled playground/content pattern), so a
  low-bandwidth learner loses no required information.
- Any optional asset or pack a flow would fetch beyond the installed local content is
  labelled with its measured size before any fetch (host-measured, per R-Q01 author/host
  separation), and declining leaves the text path fully usable. No silent bulk download,
  no mandatory account (settled `learning-paths` local-completion rule).
- A locale overlay installs without re-downloading the base pack (AC-30 settled), and
  knowledge export is a local file write — bandwidth-zero by construction.

### D7. Accessibility by reference; learning-specific content rules only

No new accessibility machinery: the flows must satisfy the living `web-ui` accessibility
requirement (landmarks, labelled controls, live regions that never steal focus, visible
focus, full keyboard operation, state never by colour alone), the living `web-ui`
reduced-motion requirement, and the living `tui` themes/`NO_COLOR`/reduced-motion
requirement (ADR-019/ADR-020/ADR-041). This change adds only content rules the living
specs do not state:

- Visual steps in knowledge entries, revision variations and milestone diagrams carry a
  text alternative naming the step and its outcome (the same pattern as the settled
  playground text alternative, AC-23).
- Revision prompts and milestone notices are announced through the existing live-region /
  TUI notice surfaces without moving focus or demanding an immediate answer (D4).
- Keyboard-only completion of save-retrieve, answer-variation and export flows is a
  scenario in the delta, checked the same way `web-ui` checks its surfaces (axe-core +
  keyboard path at apply time).

### D8. Milestones are derived views; export reuses the settled redacted path

A milestone is a derived, read-only view over settled records: verified primitives,
checkpoint completions, rubric levels with linked evidence, and contribution attribution.
Each milestone entry names its evidence links and its origin label — `simulated`,
`assisted` (with the assistance level) or `independent` — reusing the attribution
vocabulary of `learning-assessment-portfolio`. Deriving a milestone creates no new
evidence and raises no rubric level; a milestone whose evidence stops verifying is
flagged for revision exactly like the underlying assessment (settled behaviour).

Portfolio entries are the learner-selected artefacts of the settled export; this change
adds no second exporter. Knowledge Markdown export follows the same rules: selected
entries only, review-and-redaction before any file is written, secrets never exportable,
private source only by explicit per-item override recorded in the manifest, provenance
retained in the file header/manifest, no network call and no automatic public sharing
(AC-31). There is no leaderboard, rank, streak counter or comparative surface anywhere in
these flows, and no milestone is framed as certification or employment proof (brief §14).

### D9. Retention, deletion and privacy follow settled learner-state rules

Knowledge rows, revision schedules and milestone derivations are learner state: local in
the Store, never telemetry (ADR-035), removable by the learner without touching project
files (settled `learning-paths` rule), and a per-entry delete removes that entry and its
index rows while leaving the evidence it referenced intact. Reset of an instance removes
its knowledge drafts and revision rows for weak topics of that instance only. Nothing in
this layer acquires a capability: knowledge/revision packs grant no network, shell or
modelUse beyond the settled per-capability prompts (R-Q03), and content is data, never
instructions (the living `knowledge-search` data-label rule covers retrieved entries).

## Risks / Trade-offs

- [Knowledge-base scope creep into a second search system] → D2 routes retrieval through
  the settled `KnowledgeIndex` port and living specs; the delta adds no backend.
- [Revision prompts becoming coercive engagement machinery] → D4 forbids streak/loss
  framing, OS notifications and background work; off-by-default with AC-32 as the test.
- [`weak topic` quietly becoming an inferred memory score] → D3 derives weakness only
  from settled evidence states; no numeric scores, no activity-count signals.
- [Locale support claimed before content exists] → D5 fixes `bn`/`en` as the supported
  set and requires labelled per-primitive fallback; untranslated content is reported,
  never silently mixed (settled AC-30 behaviour).
- [Milestones inflating into credentials] → D8 derives them from settled evidence only,
  labels origin, and forbids certification framing (EDU-23, brief §14).
- [Archive order with siblings] → `learning-paths` → this change →
  `learning-assessment-portfolio` ordering in D1 (tasks §4).

## Migration Plan

Not applicable (spec-only; no runtime behaviour ships). Implementation follow-on, after
the three siblings are implemented: knowledge-entry tables via a forward-only Store
migration, entry kinds indexed through the existing `KnowledgeIndex` sync, revision
schedule rows derived from attempt/chapter/rubric state, glossary lookup beside the
translation overlay loader, milestone derivation over existing evidence/assessment rows,
and Markdown export through the existing redactor path. Rollback of this spec change is
reverting the change folder; nothing depends on it yet.

## Platform behaviour

No OS-specific behaviour is introduced: entries, schedules and derivations are Store rows
byte-identical across platforms, Markdown export is plain files, and locale overlays are
JSON packs. Keyboard/focus/reduced-motion behaviour follows the living `web-ui`/`tui`
specs per platform (ADR-023); no OS notification API is used on any platform (D4), so
there is no per-OS permission surface to detect. Where a variation or asset needs a
platform tool, the existing doctor/capability detection reports it unavailable rather
than failing silently (settled pattern).

## Open questions

- **OA-30 (owner):** how the optional learning runtime runs (bundled in the SEA binary /
  dynamically loaded / small embedded interpreter) — gates R-Q05 packaging; the storage
  and behaviour contracts here are packaging-independent.
- **OA-33 (owner, decided 2026-12-14):** group A (Pyodide, Blockly, JupyterLite) approved
  as optional packs, fetched only when a profile needs them and each passing the licence
  gate (verified in R-N19); group B (QEMU, containerlab, Mininet, Renode, Godot,
  OpenTofu) detect-only ('install X to unlock'); group C (OWASP Juice Shop) sandbox-only;
  group D (Sandpack hosted bundler, Killercoda, Wokwi) refused. Those runtimes are
  specified in R-Q08D; this spec adds no runtime and no dependency, and its knowledge,
  revision and export flows need none of them.
- **OA-34 (owner):** per-profile disk budgets — bounds knowledge-entry growth later
  (R-Q05); the learner-owned separation contract (D2/D9) does not depend on the numbers.
- OA-29/OA-31/OA-35/OA-36 (registry repos, signing, hosting, content licences) gate
  distribution and publishing only; local knowledge, revision and export are unaffected
  and decided here.
- Non-blocking: whether authored variations are seeded per pack (same surface, new seed)
  or fully authored variants — the requirement fixes the observable contract (same
  objective/difficulty, answer not replayable, ordinary attempt recording), not the
  authoring mechanics.
