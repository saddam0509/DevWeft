# Consolidated Review Report: M10-01 agent plugin detection, install offer and TokenEconomizer report

- **Target:** `design-under-review.md` (33 lines)
- **Mode:** uninterrupted. No checkpoints, run headless.
- **Date:** 2026-12-11
- **GoldfishContext:** none. No context was supplied, the target has no Markdown links, and ADR-042, `docs/architecture/UX-API-CONTRACTS.md`, the other ADRs and the `packages/devweft` source are not in the workspace.
- **Semantic split:** none of the headings `## Detailed Implementation Plan`, `## Implementation Plan`, `## Work Breakdown` or `## Implementation Steps` exists. FeatureRange is 1..33. DetailedRange is N/A.

## Stage status

| Stage | Report | Status |
| :--- | :--- | :--- |
| 5 Initial Zoom Out | `zoom_out_report.md` | Ran (zoom-out and inventive catalyst) |
| 6 Comprehension | `comprehension_report.md` | Ran |
| 7 Critic (single pass) | `critic_report.md` | Ran (design, structural, style) |
| 8 Intermediate Zoom Out | `intermediate_zoom_out_report.md` | Ran |
| 9 Implementation Readiness | none | **Not run.** DetailedRange is N/A because the document has no implementation-plan section. Run Stage 9 once a `design.md` or implementation plan exists. |

**Failed reviewers:** none.

## Verdict

**Not ready for approval.** There are 3 Blockers. One of them is a security defect in the design itself: a sandboxed agent can get code running on the host. The other two are gaps the feature-spec standard requires to be filled.

Where reviewers disagreed, this report follows Stage 8's simplicity audit. Stage 8 read every earlier report, and its dispositions avoid piling three sandbox mechanisms and two install-state models onto a 33-line proposal. Fixes it rejected are listed under "Rejected or deferred" with the reason.

Every citation below refers to `design-under-review.md`.

---

## 🔴 Blockers

### A1. Close the sandbox escape through `~/.tokeneconomizer/bin/te`
- **Citation:** "What Changes" → Sandbox: "bind `~/.tokeneconomizer` read-write when it exists"; "What Changes" → agentplugins: "from `~/.tokeneconomizer/bin/te` or the pinned clone".
- **Problem:** At L1 and unsealed L2, an agent can write to the folder holding `bin/te`. The report builder runs on the host and executes that file. A prompt-injected agent can therefore replace it and run code outside the sandbox. A modified `te` would also no longer come from the pinned commit.
- **Action:**
  - Run `te` only from the DevWeft-owned pinned clone, and never bind that clone into the sandbox.
  - Delete the `~/.tokeneconomizer/bin/te` fallback.
  - Bind read-write only the TE state subpath that the hooks write. If that subpath cannot be named, bind the folder read-only.
  - Add this to the Risks table (A3).

### A2. Add a short "Alternatives Considered" section
- **Citation:** no such heading exists. "Owner approval required": "None: ADR-042 already approved consent-gated install, the pinned commit, and the OpenCode symlink exception".
- **Problem:** The feature-spec standard fails any spec that shows a single path. The document hands every choice to ADR-042, which a reader cannot see.
- **Action:** Write one line each, with the reason for rejecting the alternative:
  - pinned clone vs upstream marketplace for TE;
  - DevWeft running the install vs printing instructions;
  - ordinary mount lists vs changing the sandbox module.

  Link ADR-042 for the rest.

### A3. Add a short "Risks & Mitigations" section
- **Citation:** no such heading exists. The sections are Why, What Changes, Out of scope, Traceability, Owner approval required and Open questions.
- **Problem:** The design installs third-party code that adds session hooks, runs external binaries from the server and widens sandbox mounts, yet it states no risks.
- **Action:** Add a table of at most 4 rows, each with its mitigation:

  | Risk | Mitigation |
  | :--- | :--- |
  | Supply chain | the pin |
  | Sandbox escape | A1 |
  | Install interrupted part-way | B2 |
  | Subprocess hang | B3 |

  Changes in CLI output formats and version skew each get one line (B6).

---

## 🟡 Major

### B1. State the effective mount mode at each sandbox level
- **Citation:** "What Changes" → Sandbox: "bind `~/.tokeneconomizer` read-write" vs "sealed L2 still drops home-covering mounts and makes every listed path read-only".
- **Action:**
  - Add a 3×2 table: L1, unsealed L2 and sealed L2, against the TE state folder and the OpenCode plugin folder.
  - At sealed L2, TE hooks are disabled, and the doctor line says so.
  - Define "home-covering" in the table caption.

### B2. Make the install keep propose-only even when a step fails
- **Citation:** "What Changes" → agentplugins: "the `te config set toolprune=propose --global` step follows a TokenEconomizer install; returns the argv arrays actually run".
- **Problem:** If the plugin install succeeds and the config step then fails, TE runs at its default pruning. That breaks ADR-042's propose-only decision.
- **Action:**
  - Run the steps in this order: clone, then `te config set toolprune=propose --global`, then marketplace add, then plugin install.
  - Stop at the first failure and return the argv run so far plus the step that failed.
  - **Unverified:** check upstream that `te config` works before the plugin is installed.

### B3. Put a timeout on every subprocess and justify the cache
- **Citation:** "What Changes" → discovery: "one failing check never breaks the scan"; agentplugins: "per registered project × agent ... cached 60 s".
- **Problem:** A hung `claude plugin list` or `te status` stalls the scan, because nothing turns a hang into a failure.
- **Action:**
  - Add a timeout to every call and treat it as a failure.
  - Cache failures for the same TTL.
  - Run the calls one after another.
  - Keep the 60 s TTL and state why: every project × agent pair costs one Python start-up per dashboard poll.

### B4. Specify the pinned clone's lifecycle and make it the only source of `te`
- **Citation:** "What Changes" → agentplugins: "from a local clone DevWeft makes at pinned commit `7993da53b42288263e2837c96707a2fc30f90066`"; Out of scope: "uninstall commands".
- **Action:**
  - Give the clone path.
  - Reuse an existing clone only if it is at the pinned commit; otherwise fail with a reason.
  - Say that a new ADR bumps the pin.
  - Say that TE installs DevWeft did not make get detection only, with no report.

### B5. Name EGM's install source
- **Citation:** "What Changes" → agentplugins: "the GitHub marketplace for EGM".
- **Action:** Give the exact marketplace identifier. Leave EGM unpinned and add one line saying why.

### B6. Parse third-party CLI output defensively, and drop speculative probes
- **Citation:**
  - "What Changes" → discovery: "Codex via `codex plugin list --json` when supported" and "EGM there reports `installed: null` unless a documented marker exists";
  - agentplugins: "`te status --json` ... mapped to `Dashboard.tokenEconomizer`".
- **Action:**
  - For Codex and EGM-on-OpenCode, return a fixed `installed: null` with a reason. Remove the "when supported" probe and the marker check.
  - When a CLI's output has an unexpected shape, report `installed: null` or omit the report, with a reason.
  - Add one recorded fixture per CLI as a contract test.

### B7. Separate the architecture from the mechanics in What Changes
- **Citation:** "What Changes" → the "New module `packages/devweft/src/agentplugins/**`" bullet, one sentence of about 150 to 170 words.
- **Action:**
  - Keep the OpenSpec headings.
  - Replace the dense bullets with a list of components, each with a one-line job: detect; catalogue and install; report; API, CLI and serve; sandbox.
  - Add one line describing the data flow and one sentence on the consent boundary: "only a local human principal with `confirm: true` can install; the API enforces it".
  - Move the argv, SHA, paths, ordering and the `te status` field mapping to `design.md`.

### B8. Inline the contract facts the design depends on, and link the rest
- **Citation:** "Why": "ADR-042 decides the product behaviour ... and `docs/architecture/UX-API-CONTRACTS.md` fixes the shapes".
- **Action:**
  - Inline what `installed: null`, `installable` and `reason` mean.
  - Add `agent` to the `POST /v1/setup/plugins/:id/install` body. The CLI takes `--agent`, but the route has no matching parameter.
  - Link ADR-042, ADR-018, UX-API-CONTRACTS.md, #91 and both upstream repos by path or URL.

### B9. Correct the claim of no new dependency
- **Citation:** "Owner approval required": "no new dependency, spend, or GitHub settings" vs "What Changes": "Python 3.10+" and "a local clone DevWeft makes".
- **Action:** Reword to: "No new DevWeft package dependency; TokenEconomizer needs Python 3.10+ and a git clone at the pinned commit (approved in ADR-042)."

### B10. Add a short Goals list
- **Citation:** "Why": "wasted tokens matter"; "Out of scope" lists non-goals only.
- **Action:** List 2 to 4 observable outcomes, for example: the user sees which plugins each agent has; an install happens only after consent; real TE savings appear in `devweft status`.

---

## 🟢 Nits

- **C1.** Match `tokeneconomizer@<known-marketplace>` instead of `@*` (D-N3).
- **C2.** Make concurrent installs of the same plugin return 409, using an in-process guard in serve (D-N4).
- **C3.** Soften "cuts session cost" to "is designed to reduce session token use" (Y-M1 / C-M10).
- **C4.** Write the SHA in one form; Traceability uses `7993da5` (S-7).
- **C5.** State the Codex deferral once, under Out of scope (Y-N6).
- **C6.** "Open questions" should say "None." and move the decisions out (S-8, Y-N7).
- **C7.** Define abbreviations on first use: "TokenEconomizer (TE)", "seam", OmniRoute, DSH, "roles designer", "store", M10-01 (Comprehension #2, #9, #10, #12, #13; Y-N4, Y-N8).
- **C8.** Restate the absolute phrases as concrete behaviour, and remove "no shell or network walks", "exact", "actually" and "absent ⇒ unchanged" (Y-N1 to Y-N3, Y-N8).
- **C9.** Make heading capitalisation consistent (S-6).
- **C10.** Define propose-only, and confirm that the offer's `changes` list includes the `--global` config step (Comprehension #14).
- **C11.** Optionally, make OpenCode detection-only in the first slice, unless #91 requires installing it (ZO8-N4).

---

## Rejected or deferred proposals

| Proposal | Source | Reason |
| :--- | :--- | :--- |
| Per-run writable copy of TE state at sealed L2, with merge-back | IC-F2 | Adds a second writer, against ADR-017, and new sandbox machinery. Disabling hooks at sealed L2 is enough (B1). |
| Stale-while-revalidate with an `asOf` field | IC-F4 | Changes the contract for a cosmetic gain. |
| Drop the 60 s cache | ZO-F5 | C-M4 showed the cost: one Python start-up per pair per poll. |
| Partial-install state, drift check on every scan, remediation argv | ZO-F8, IC-F3, C-M3 | Configuring TE before activation (B2) avoids the state entirely. |
| Formal schema validation of three CLIs | C-M5 | Defensive parsing plus fixtures (B6) covers the risk. |
| Rename headings to feature-spec names | C-M7 | Conflicts with the document's OpenSpec proposal convention. |
| Move EGM-on-Claude-Code to a follow-up | ZO-F3 | It is cheap: the same list call and one install pair. **Unverified:** that ADR-042 and #91 include EGM. |
| Pin EGM | C-M2 | Would create a second clone-and-pin pipeline. Naming the source (B5) is enough. |
| Python pre-install check | Comprehension #8 | With configure-first ordering, the first `te` call fails with a clear reason. |
| Seam signatures and glossary paraphrase in the proposal | Comprehension #2, #3; ZO-F1 | Belong in `design.md` or linked sources; a copy here would drift. |

---

## Traceability matrix

| Raw finding | Stage | Action item |
| :--- | :--- | :--- |
| IC-F1 | 5 | A1 |
| C-B3 (D-B3) | 7 | A1 |
| ZO8-B1 | 8 | A1 |
| C-B1 (D-B1, S-1) | 7 | A2 |
| ZO8-M6 | 8 | A2, A3 |
| C-B2 (D-B2, S-2) | 7 | A3 |
| ZO-F7, IC-F2 | 5 | B1 (IC-F2's copy rejected) |
| Comprehension #1 | 6 | B1 |
| C-M1 (D-M1, Y-M3) | 7 | B1 |
| ZO8-M1 | 8 | B1 |
| ZO-F8, IC-F3 | 5 | B2 |
| C-M3 (D-M3) | 7 | B2 |
| ZO8-M2 | 8 | B2 |
| ZO-F5, IC-F4 | 5 | B3 (both rejected in part) |
| C-M4 (D-M4) | 7 | B3 |
| ZO8-M3 | 8 | B3 |
| ZO-F6 | 5 | B4, B9 |
| Comprehension #7 | 6 | B4, B5 |
| C-M6 (D-M6) | 7 | B4 |
| ZO8-M7 | 8 | B4, B6 |
| C-M2 (D-M2, Y-M4) | 7 | B5 |
| ZO8-M4 | 8 | B5 |
| ZO-F4 | 5 | B6 |
| Comprehension #6, #11 | 6 | B6 |
| C-M5 (D-M5) | 7 | B6 |
| ZO-F2, ZO-F9 | 5 | B7 |
| C-M8 (S-4, Y-M5) | 7 | B7 |
| ZO8-M5 | 8 | B7 |
| ZO-F1 | 5 | B8 |
| Comprehension #3, #4, #5 | 6 | B8 |
| D-N2 | 7 | B8 |
| S-5 | 7 | B8 |
| ZO8-N1 | 8 | B8 |
| C-M9 (Y-M2, D-N1) | 7 | B9 |
| Comprehension #8 | 6 | B9 (pre-check rejected) |
| ZO8-N2 | 8 | B9 |
| C-M7 (D-M7, S-3) | 7 | B10 (heading renames rejected) |
| ZO-F3 | 5 | Rejected (see table) |
| D-N3 | 7 | C1 |
| D-N4 | 7 | C2 |
| C-M10 (Y-M1) | 7 | C3 |
| S-7, Y-N5 | 7 | C4 |
| Y-N6 | 7 | C5 |
| S-8, Y-N7 | 7 | C6 |
| Comprehension #2, #9, #10, #12, #13 | 6 | C7 |
| Y-N4, Y-N8 | 7 | C7 |
| Y-N1, Y-N2, Y-N3, Y-N9 | 7 | C8 |
| S-6 | 7 | C9 |
| Comprehension #14 | 6 | C10 |
| ZO8-N3 | 8 | C1 to C5 |
| ZO8-N4 | 8 | C11 |

## Limits of this review

- No reviewer could see ADR-042, UX-API-CONTRACTS.md, the other ADRs or the source tree. Reuse was not checked, and neither was alignment with project docs. Some Majors, such as B5 and B8, may already be answered in those sources. They still apply, because the proposal has to stand on its own text.
- Two Stage 8 dispositions rest on unverified assumptions:
  - that `te config` works before the plugin is installed (B2);
  - that ADR-042 and #91 cover EGM (the ZO-F3 rejection).
- Stage 9 did not run (see Stage status).
