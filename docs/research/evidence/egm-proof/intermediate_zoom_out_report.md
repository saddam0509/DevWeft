# Stage 8: Intermediate Zoom Out Review

- **Target:** `design-under-review.md`, lines 1-33. It has not changed since Stage 5.
- **Reviewer:** `egm-zoom-out`, standard `zoom-out-standard`.
- **Context:** the earlier stage reports `zoom_out_report.md`, `comprehension_report.md` and `critic_report.md`. No other GoldfishContext was supplied, and the ADRs and source tree were unavailable.
- **Job:** audit the fixes that Stages 6 and 7 proposed for simplicity and scope, and flag anything Stage 5 missed.

**Verdict: Needs revision.** 1 Blocker, 7 Major, 4 Nit.

Stages 5 to 7 proposed more than 40 changes. If all of them were applied, this 33-line OpenSpec proposal would turn into a spec several hundred lines long, with:

- three different sandbox strategies;
- two cache strategies;
- two models of install state;
- a second pinned-clone pipeline.

Most of the safety concerns behind these fixes are real. Most of the proposed mechanisms are unnecessary, because one structural choice removes the need for them: a single DevWeft-owned `te` that is never mounted into the sandbox, configured before the plugin is activated.

---

## Blocker

### ZO8-B1. Sandbox escape through a writable host binary (raised from Stage 5 Major)
- **Citation:** Sandbox: "bind `~/.tokeneconomizer` read-write when it exists". Report builder: "from `~/.tokeneconomizer/bin/te` or the pinned clone". Sources: IC-F1, C-B3.
- **Problem:** At L1 and at unsealed L2, an agent can replace a file that DevWeft later runs on the host. Stage 5 Part A missed this entirely.
- **Recommendation:** Run `te` only from the DevWeft-owned pinned clone, never bind the clone into the sandbox, and drop the `~/.tokeneconomizer/bin/te` fallback. Make only the TE state subpath that the hooks write read-write. If that subpath cannot be named, bind the folder read-only. Do not adopt C-B3's option of running `te status` at the sandbox level.

## Major

### ZO8-M1. Three competing sandbox fixes: choose the smallest
- **Citation:** IC-F2 (per-run copies with merge-back), C-M1, ZO-F7 and Comprehension #1 (a table).
- **Recommendation:** At sealed L2, TE hooks are disabled and the doctor line says so. Add one 3×2 table of mount modes, with a caption that defines "home-covering". Reject per-run copies: they create a second writer, which conflicts with ADR-017, and they add sandbox machinery.

### ZO8-M2. Configure TE before activating the plugin, instead of adding partial-install states
- **Citation:** ZO-F8, IC-F3, C-M3.
- **Recommendation:** Run the steps in this order: clone, then `te config set toolprune=propose --global`, then marketplace add, then plugin install. Stop at the first failure and return the argv run so far plus the step that failed. A propose-only setting left behind by a failed install is harmless. Do not add a partial-install state, a drift check on every scan, or remediation argv. One assumption needs checking upstream: that `te config` works before the plugin is installed.

### ZO8-M3. Keep the 60 s TTL; Stage 5's "drop the cache" was wrong
- **Citation:** ZO-F5, IC-F4, C-M4.
- **Recommendation:**
  - Keep the TTL and add one line explaining it: every project × agent pair costs one Python start-up, and the dashboard polls.
  - Cache failures for the same TTL.
  - Add a timeout to every subprocess call. Stage 5 missed this; without it, "one failing check never breaks the scan" is false.
  - Run the calls one after another.
  - Reject stale-while-revalidate and the `asOf` field.

### ZO8-M4. EGM on Claude Code is cheap: keep it and cut only EGM-on-OpenCode
- **Citation:** ZO-F3, the Stage 5 slice, C-M2.
- **Recommendation:**
  - EGM detection reuses the same `claude plugin list` call, and its install is one marketplace add plus one install. All the costly scope is TE.
  - Name the exact marketplace identifier for EGM and leave it unpinned, with a one-line reason.
  - Do not build a second clone-and-pin pipeline for EGM.

### ZO8-M5. The critic's restructure conflicts with the OpenSpec convention
- **Citation:** C-M7, C-M8, ZO-F2. The document's own text: "editing `openspec/specs/` directly (archived by the lead architect)".
- **Recommendation:**
  - Keep the Why, What Changes and Out of scope headings.
  - Split the dense bullets into a short list of components, each with a one-line job, plus one line describing the data flow.
  - Move the argv, the SHA, the paths, the ordering and the `te status` mapping to the change's `design.md`.

### ZO8-M6. Alternatives and Risks sections are needed, but only in short form
- **Citation:** C-B1, C-B2.
- **Recommendation:**
  - **Alternatives:** three one-line entries (pinned clone vs marketplace; running the install vs printing instructions; ordinary mount lists vs changing the sandbox module), plus a link to ADR-042.
  - **Risks:** a table of at most four rows: supply chain, sandbox escape, install interrupted part-way, hung subprocess.

### ZO8-M7. Validation and version-skew fixes are bigger than the risk
- **Citation:** C-M5, C-M6, Comprehension #7 and #11, ZO-F6.
- **Recommendation:**
  - Parse defensively: an unexpected shape gives `installed: null`, or omits the report, with a reason.
  - Add one recorded fixture per CLI.
  - Version policy in one line: detection reports what is installed, DevWeft never re-pins, and the report runs only from the pinned clone. TE installs that DevWeft did not make get detection only, and the document should say so.
  - Clone rule: reuse an existing clone if it is at the pinned commit, otherwise fail with a reason.

## Nit

- **ZO8-N1.** Prefer links to paraphrase for the glossary requests (Comprehension #2, #3, #9, #12, #13 and ZO-F1). Inline only `installed: null`, `installable` and `reason`, plus the one consent-boundary sentence from ZO-F9.
- **ZO8-N2.** Do not add a Python pre-install check (Comprehension #8). With configure-first ordering, the first `te` call fails and its stderr becomes the reason.
- **ZO8-N3.** Accept these cheap fixes as proposed: D-N2 (add `agent` to the install body, which Stage 5 missed), D-N3, C-M10, S-7, Y-N6. For D-N4, use an in-process guard that returns 409 instead of a file lock.
- **ZO8-N4.** Optionally, make OpenCode detection-only for now, unless #91 requires the OpenCode install. That would remove the symlink exception and the second sandbox bind.

## Disposition of earlier findings

- **Accept:**
  - C-B3 / IC-F1, as ZO8-B1
  - C-M1, in table form
  - ZO-F4, ZO-F9 and C-M9
  - the timeouts from C-M4
  - D-N2, D-N3, S-7, Y-N6 and C-M10
- **Accept in a smaller form:**
  - C-B1 and C-B2, per ZO8-M6
  - ZO-F1, ZO-F2 and C-M8, per ZO8-M5
  - C-M5, C-M6, ZO-F6 and Comprehension #7, per ZO8-M7
  - ZO-F8, IC-F3 and C-M3, per ZO8-M2
  - C-M2: name the marketplace, no pin
  - D-N4: a 409 guard
- **Reject:**
  - IC-F2 per-run copies
  - IC-F4 stale-while-revalidate and `asOf`
  - ZO-F5 dropping the cache
  - C-M7 heading renames
  - the IC-F3 drift check on every scan
  - the partial-install contract state
  - formal schema validation
  - the Comprehension #8 pre-check
  - seam signatures and glossary paraphrase in the proposal
  - ZO-F3, moving EGM on Claude Code to a follow-up
- **Keep from Stage 5:**
  - argv-only execution
  - seams
  - "one failing check never breaks the scan", now with timeouts
  - savings are never estimated
  - the sandbox module stays untouched

**Unverified:** ZO8-M2 assumes `te config` works before the plugin is installed. ZO8-M4 assumes that ADR-042 and #91 include EGM.
