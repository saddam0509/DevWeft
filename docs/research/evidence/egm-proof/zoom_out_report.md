# Stage 5: Initial Zoom Out Review

- **Target:** `design-under-review.md` (lines 1-33, full file)
- **GoldfishContext:** none. This was a headless run, so no context files were supplied, and the document has no Markdown links.
- **Review limits:** the workspace holds only the design document. ADR-042, ADR-017/018/020/022/037/038/041, `docs/architecture/UX-API-CONTRACTS.md`, EXECUTION.md and the `packages/devweft` source are absent. Claims that rest on those sources are unverified, and no reviewer could search for reusable code.
- **Reviewers:** `egm-zoom-out` (standard `zoom-out-standard`), `egm-inventive-catalyst` (Mode: REVIEW).

---

## Part A: Zoom Out (egm-zoom-out)

**Verdict: Needs revision.** 0 Blockers, 7 Major, 2 Nit.

### ZO-F1. Major: the design cannot be judged on its own text
- **Citation:** "Why": "ADR-042 decides the product behaviour ... and `docs/architecture/UX-API-CONTRACTS.md` fixes the shapes"; "Owner approval required": "None: ADR-042 already approved ...".
- **Problem:** The document names the fields of `DiscoveryReport.agents[].plugins`, `AgentPluginOffer` and `Dashboard.tokenEconomizer`, the install request and response, and the approvals, but defines none of them. They exist only in sources the reader cannot see. A fresh reader cannot check that the design matches the contract, or that no owner approval is needed.
- **Fix:** Summarise each contract shape inline: field names, which fields can be null, and what `installed: null` means. Quote each ADR-042 decision the design relies on in one line.

### ZO-F2. Major: "What Changes" is written at command level, not as a design
- **Citation:** the "New module `packages/devweft/src/agentplugins/**`" bullet and the "Plugin detection in discovery" bullet.
- **Problem:** A single sentence of about 150 words covers three components: the catalogue, the installer and the report builder. It mixes in the full commit SHA, exact argv strings, binary lookup paths, the 60 s TTL and the order of entries. The components, the data flow and the trust boundaries get lost.
- **Fix:** List the three components, each with a one-line job. Add a data-flow line and state the consent boundary. Move the per-agent commands, SHA, paths and ordering into a "Per-agent mechanics" table.

### ZO-F3. Major: the "Why" section does not justify EGM, which is half the scope
- **Citation:** "wasted tokens matter ... Elephant-Goldfish Model ... provides fresh-eyes reviewer agents."
- **Problem:** The stated problem is token waste. EGM adds reviewer agents, which spend tokens, yet supporting it roughly doubles the scope. Nothing uses EGM detection yet, because the "EGM review step in the roles designer" is out of scope.
- **Fix:** Either state why EGM belongs here, or split EGM into its own follow-up change.

### ZO-F4. Major: code paths built for capabilities that do not exist yet
- **Citation:** "Codex via `codex plugin list --json` when supported, else `installed: null`"; "EGM there reports `installed: null` unless a documented marker exists".
- **Problem:** The design never offers Codex install, and the EGM-on-OpenCode marker has not been documented. Probing for either adds branches and tests that pay nothing back today.
- **Fix:** Return a fixed `installed: null` with a reason, and add the probes once the upstream capability exists.

### ZO-F5. Major: the 60 s cache is a premature optimization
- **Citation:** "mapped to `Dashboard.tokenEconomizer`, cached 60 s".
- **Problem:** Nothing shows a bottleneck: the document gives no poll rate, no count of project × agent pairs and no `te status` latency. The cache also brings staleness and invalidation rules.
- **Fix:** Compute the report on request. If the cache stays, give the evidence and say what invalidates it, for example right after an install.

### ZO-F6. Major: DevWeft becomes the package manager for a third-party clone
- **Citation:** "from a local clone DevWeft makes at pinned commit `7993da53...`"; "from `~/.tokeneconomizer/bin/te` or the pinned clone"; Out of scope: "uninstall commands".
- **Problem:** The design leaves out:
  - where the clone lives;
  - who bumps the pin;
  - what happens when a clone already exists, has local changes or sits at another commit;
  - how a user removes the clone.

  `te` can come from either of two places, so its behaviour depends on hidden state. The claim "no new dependency" also looks doubtful, because the design needs Python 3.10+ and a vendored third-party checkout.
- **Fix:** Name one source for the `te` binary. State the clone location, what happens when a clone already exists, and how the pin is updated. Explain why TE cannot use the same marketplace-by-reference install as EGM. Either restate "no new dependency" precisely or cite ADR-042.

### ZO-F7. Major: the sandbox section contradicts itself
- **Citation:** "bind `~/.tokeneconomizer` read-write when it exists ... sealed L2 still drops home-covering mounts and makes every listed path read-only".
- **Problem:** At sealed L2 the text does not say whether the TE state bind is dropped, made read-only or kept writable. If it is read-only, TE hooks may fail at the level where the sandbox is most used. The text also widens the sandbox with a writable home path and does not discuss it.
- **Fix:** Add a table with sandbox levels as rows (L1, L2, sealed L2) and the two folders as columns (TE state folder, OpenCode plugin folder), giving the effective mount mode in each cell. Say what TE does when its state is read-only, and cite the ADR clause that allows the bind.

### ZO-F8. Nit: the post-install config step has no failure rule
- **Citation:** "the `te config set toolprune=propose --global` step follows a TokenEconomizer install".
- **Problem:** If this step fails, TE runs at its default pruning mode, which breaks propose-only.
- **Fix:** Define a partial-install result and show the mismatch in the dashboard or doctor output.

### ZO-F9. Nit: no single statement of the consent and trust boundary
- **Citation:** "local scope + human principal, `confirm === true` required"; CLI "`--yes`".
- **Problem:** The consent rules are spread across the API, CLI and Serve bullets.
- **Fix:** Add one sentence near the top saying the API, and not only the CLI, enforces confirmation by a local human principal.

**Keep:** the API is decoupled through injected seams; commands run as argv arrays with no shell; one failing check never breaks the scan; savings are never estimated; the sandbox module itself does not change.

**Suggested smallest complete slice:** TokenEconomizer for Claude Code and OpenCode, covering detection, consent-gated install, an uncached report and the sandbox table. Codex and EGM-on-OpenCode return a fixed `installed: null`. EGM moves to a follow-up change.

---

## Part B: Inventive Catalyst (egm-inventive-catalyst, Mode: REVIEW)

**Verdict:** the design contains false compromises. 3 Major, 1 Nit.

### IC-F1. Major: a writable state bind exposes a binary that runs on the host
- **Citation:** Sandbox: "bind `~/.tokeneconomizer` read-write when it exists"; report builder: "`te status --json ...` from `~/.tokeneconomizer/bin/te` or the pinned clone".
- **False compromise:** The design treats "TE needs writable state" and "the sandbox holds" as one decision, and settles it by making the whole folder writable. That folder holds `bin/te`, which DevWeft runs on the host. A sandboxed agent at L1, or at unsealed L2, can rewrite that binary and so escape the sandbox. The rewrite would also break the guarantee that `te` comes from the pinned commit.
- **Transform (Extraction / Segmentation):** Keep the executable apart from the state. Run `te` only from the DevWeft-owned pinned clone, and never bind the clone into the sandbox. Make writable only the state subpaths the hooks actually write. Either drop the `bin/te` fallback or check that it matches the pinned commit.
- **Secondary liabilities:** the design must list TE's state layout, which can drift upstream. One more mount spec to maintain. Users with no pinned clone lose the report.

### IC-F2. Major: sealed L2 silently disables TE
- **Citation:** "sealed L2 still drops home-covering mounts and makes every listed path read-only".
- **False compromise:** The design accepts "sealed means TE is broken" without saying how the hooks fail.
- **Transform (Cheap Dispensables + Intermediary):** Give each sealed run a writable copy of the TE state that is thrown away afterwards. Either discard the copy or have a single writer on the host merge it back, as ADR-017 requires. Otherwise say plainly in the doctor output "TE hooks disabled at sealed L2" and do not register the hooks.
- **Secondary liabilities:** merge conflicts, copy cost, and savings data that arrives late or is lost.

### IC-F3. Major: a non-atomic install can leave TE running without propose-only
- **Citation:** "the `te config set toolprune=propose --global` step follows a TokenEconomizer install; returns the argv arrays actually run".
- **False compromise:** The design treats "the steps ran" as proof that the approved end state was reached.
- **Transform (Preliminary Action + Self-Service):** Write the propose-only config before the plugin is activated, or check it after the install and report a partial status. Have discovery re-check the setting on every scan and report any drift.
- **Secondary liabilities:** one more subprocess per scan, a new partial-install state in the contract, and a dependency on the output format of `te config get`.

### IC-F4. Nit: on failure the report disappears and looks like "not installed"
- **Citation:** "cached 60 s, omitted on any failure, savings never estimated".
- **Transform (Beforehand Cushioning):** Keep serving the last good report (stale-while-revalidate), with an `asOf` timestamp and a failure reason. Omit the report only when no good one has ever existed.
- **Secondary liabilities:** numbers on screen may be stale, and the contract needs an `asOf` field.

**Checked and not false compromises:** commands run as argv arrays only, Codex returns `installed: null` / `installable: false`, and the api module stays decoupled through seams.
