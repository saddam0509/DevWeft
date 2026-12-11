# Stage 7: Critic Review (single pass, uninterrupted)

- **Target:** `design-under-review.md`, FeatureRange lines 1-33.
- **GoldfishContext:** none.
- **Reviewers and standards:**
  - `egm-design`, standard `feature-spec-standard`
  - `egm-structural`, standard `feature-spec-standard`
  - `egm-style`, no standard
- **Failed reviewers:** none.

**Overall verdict: FAIL.** Two reviewers found the same two Blockers against the feature-spec standard: there is no Alternatives Considered section and no Risks & Mitigations section. The design critic adds a third Blocker, a path for a sandboxed agent to break out of the sandbox.

Each finding is tagged with its source: `D` = design critic, `S` = structural, `Y` = style. Findings that two or more reviewers raised are merged and tagged with every reviewer that raised them.

---

## Blockers

### C-B1. The Alternatives Rule is not met (D-B1, S-1)
- **Citation:** the whole document has no "Alternatives Considered" heading. Under "Owner approval required": "None: ADR-042 already approved ...".
- **Problem:** The standard fails any spec that proposes a single path without showing that other viable designs were rejected. Every choice has an obvious alternative that the document never discusses:
  - detecting the plugin and printing instructions, against having DevWeft run the install;
  - installing from the upstream marketplace, against cloning at a pinned commit;
  - creating an OpenCode symlink, against copying the file or adding a config entry;
  - running `te status`, against reading TE's state files;
  - using a 60 s cache, against fetching live data;
  - using the ordinary mount lists, against changing the sandbox module.
- **Fix:** Add `## Alternatives Considered`. List each alternative with a concrete reason for rejecting it, and summarise the ADR-042 reasoning inline.

### C-B2. There is no Risks & Mitigations section (D-B2, S-2)
- **Citation:** the sections are only Why, What Changes, Out of scope, Traceability, Owner approval required and Open questions.
- **Problem:** The feature installs third-party code that adds session hooks, runs external binaries from the server, and changes sandbox mounts, yet it states no risks. The mitigations it does have, such as "Argv arrays only", "one failing check never breaks the scan" and `confirm === true`, are scattered and are not tied to any stated risk.
- **Fix:** Add `## Risks & Mitigations`. For each risk give the failure mode, its impact and the mitigation. Cover at least: supply chain, the sandbox (C-B3, C-M1), partial installs (C-M3), hanging subprocesses and fan-out (C-M4), changes in CLI output formats (C-M5), and version skew (C-M6).

### C-B3. A sandboxed agent can rewrite a binary the host runs (D-B3)
- **Citation:** Sandbox: "bind `~/.tokeneconomizer` read-write when it exists". Report builder: "`te status --json ...` from `~/.tokeneconomizer/bin/te` or the pinned clone".
- **Problem:** At L1 and L2 the agent can write to `~/.tokeneconomizer`. The report builder runs outside the sandbox and executes `~/.tokeneconomizer/bin/te`. A compromised or prompt-injected agent can replace `bin/te`, or TE's code or hooks, and so run code on the host. Stage 5 raised this independently as IC-F1.
- **Fix:** Bind only TE's state subdirectory read-write and keep `bin/` and code read-only. Run `te` only from the DevWeft-managed pinned clone, after checking its integrity. Alternatively, run `te status` at the same sandbox level. Whichever option is chosen, state it explicitly.

---

## Majors

### C-M1. The sandbox rules for L2 contradict each other (D-M1, Y-M3, S-2)
- **Citation:** "bind `~/.tokeneconomizer` read-write" against "sealed L2 still drops home-covering mounts and makes every listed path read-only".
- **Problem:** The document does not say whether TE's folder is writable, read-only or dropped at sealed L2. It also never defines "home-covering".
- **Fix:** Add a table with rows L1, unsealed L2 and sealed L2. For each row give the effective mode of both binds and how TE behaves. Define "home-covering".

### C-M2. EGM is installed from an unpinned source (D-M2, Y-M4)
- **Citation:** "pinned commit `7993da53...` for TokenEconomizer and the GitHub marketplace for EGM".
- **Problem:** "The GitHub marketplace" does not identify a source, and EGM is not pinned while TE is.
- **Fix:** Name the exact marketplace argument. Then either pin EGM or justify leaving it unpinned.

### C-M3. A partial install has no rollback, and propose-only can be lost (D-M3)
- **Citation:** "`claude plugin marketplace add` then `claude plugin install` ... the `te config set toolprune=propose --global` step follows"; "uninstall commands" are out of scope.
- **Problem:** If the plugin install succeeds and the toolprune step then fails, TE runs with its default pruning, against ADR-042. Nothing is rolled back and there is no uninstall. Stage 5 raised the same problem as IC-F3 and ZO-F8.
- **Fix:** Set or verify toolprune before or after activation, and return per-step results, for example `installed: true, configured: false`, with remediation argv.

### C-M4. Subprocesses have no timeouts, and the fan-out has no limit (D-M4)
- **Citation:** "one failing check never breaks the scan"; "per registered project × agent ... cached 60 s".
- **Problem:** A hung CLI call stalls the scan or the dashboard. N projects × 3 agents means up to 3N Python start-ups every 60 s.
- **Fix:** Set a timeout on each call and treat a timeout as a failure. Cap concurrency. State how the cache is refreshed and whether failures are cached.

### C-M5. The design assumes third-party CLI output shapes without saying so (D-M5)
- **Citation:** "`claude plugin list --json` matching `tokeneconomizer@*`", "`codex plugin list --json` when supported", "`te status --json` ... mapped to `Dashboard.tokenEconomizer`".
- **Problem:** "When supported" is undefined, and a change to any of the three schemas would silently drop data.
- **Fix:** Define the rule for detecting support and the mapping for each field. Validate the output against a schema and report a reason when it does not match. Add contract fixtures for each CLI.

### C-M6. Version skew with existing installs is not covered (D-M6)
- **Citation:** "(enabled + version)"; "from `~/.tokeneconomizer/bin/te` or the pinned clone".
- **Problem:** A user may already have a TE version other than `7993da5`. The document does not say whether DevWeft flags it, re-pins it or refuses, or which `te` binary wins.
- **Fix:** Define the policy for an existing non-pinned version and the order in which DevWeft resolves the binary.

### C-M7. Goals and success criteria are missing, and sections do not follow the standard's names (D-M7, S-3)
- **Citation:** "Why", "What Changes" and "Out of scope" headings.
- **Problem:** There is no Goals list and no description of how data flows. The section names do not follow the standard (Problem Statement, Goals & Non-Goals, Proposed Architecture).
- **Fix:**
  - Rename "Why" to Problem Statement.
  - Add Goals & Non-Goals, with observable outcomes as goals, and move Out of scope under it.
  - Rename "What Changes" to Proposed Architecture and open it with one data-flow line.

### C-M8. The What Changes bullets are too dense to review (S-4, Y-M5)
- **Citation:** the "New module `packages/devweft/src/agentplugins/**`" bullet, which is about 150-170 words in one sentence, and the "Plugin detection in discovery" bullet.
- **Fix:** Give each component its own H3 (detection, catalogue, install, report, API, CLI, serve wiring, sandbox), with one fact per bullet. Write the install steps as an ordered list and add a per-agent table with columns Agent | Detection | Install | Notes.

### C-M9. "No new dependency" conflicts with the Python 3.10+ requirement and the vendored clone (Y-M2, S-2, D-N1)
- **Citation:** "no new dependency, spend, or GitHub settings" against "Python 3.10+" and "a local clone DevWeft makes".
- **Fix:** Reword to: "No new DevWeft package dependency. TokenEconomizer needs Python 3.10+ and a git clone at the pinned commit; ADR-042 approved both."

### C-M10. The claim that TE cuts cost has no evidence (Y-M1)
- **Citation:** "TokenEconomizer (microsoft, MIT) cuts session cost by injecting per-repository micro-skills".
- **Fix:** Write "is designed to reduce ...", give the full repo URLs, and cite measured savings if ADR-042 has them.

---

## Nits

- **D-N2. The install API shape is incomplete.** The route `POST /v1/setup/plugins/:id/install` has no agent parameter, but the CLI takes `--agent`. Define the request body `{ agent, confirm }` and the error responses.
- **D-N3. The `tokeneconomizer@*` wildcard accepts a look-alike plugin from any marketplace.** Match on known marketplace sources.
- **D-N4. The clone has no defined location, ownership, reuse or cleanup, and nothing stops two installs running at once.** Add a lock or an idempotency rule, as the cited ADR-017 single-writer rule suggests.
- **S-5 / Y-M1. No references are links.** Link the ADRs, PRD items, the contracts file, GitHub #91 and the upstream repos.
- **S-6. Heading capitalisation is inconsistent.**
- **S-7 / Y-N5. The pinned SHA appears in two forms:** the full SHA in What Changes and `7993da5` in Traceability.
- **S-8 / Y-N7. "Open questions" says "None blocking" but lists decisions, not questions.** Move those decisions to Non-Goals.
- **Y-N1. "never breaks the scan" and "savings never estimated" are absolute wording.** Restate them as concrete behaviour.
- **Y-N2. "no shell or network walks" is jargon** and appears to conflict with the network clone during install.
- **Y-N3. Drop the filler words "exact" and "actually".**
- **Y-N4. Names are inconsistent: TokenEconomizer, TE and `te`.** Define "TE" on first use and use `te` only for the binary.
- **Y-N6. The Codex deferral is stated three times.**
- **Y-N8. "absent ⇒ unchanged" is symbol shorthand, and "seam" is never defined.**
- **Y-N9. "fixes the shapes" should be "defines the shapes".** Also make "wasted tokens matter" concrete.

**Reviewers' shared caveat:** none of the reviewers could see ADR-042, UX-API-CONTRACTS.md or the source code. Some findings, such as C-B1, C-M2 and D-N2, may be partly answered there. They still apply, because the feature-spec standard requires the spec to stand on its own.
