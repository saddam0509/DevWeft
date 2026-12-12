# Capability audit — findings (2026-12-12)

Companion to [MATRIX.md](MATRIX.md). This file records how the matrix was built, where claims disagreed, and what to do next. Task `46b1446e` (IMPL-AUDIT-CAPABILITY); baseline `docs/foundation` @ `ccc1da3`; branch `task/audit-capability-evidence`. Research evidence only — nothing here changes product code, specs, ADRs or status files.

## 1. Method and sources

Graphify first, as instructed: `graphify query "product capabilities scheduler task lifecycle"` (160 nodes; start nodes included `ServeHandler.schedulerCandidates()`, `SandboxBackend`, store/controller), `graphify section "Completion matrix" ROADMAP.md`, `graphify query "completion matrix capabilities verified partial"`, plus `graphify explain "ROADMAP"` (ambiguous — two nodes; the section read resolved it). Raw files were then read only where the graph/status already located them: the 10-row ROADMAP matrix, DEVELOPMENT-PLAN milestones M1 tasks, all 44 living specs (purpose + requirement counts), the archive listing (112 changes), OWNER-ACTIONS OA-1…OA-22, PROJECT-STATUS/SESSION-HANDOVER latest sections, TRACEABILITY DW-001…DW-025, CI workflow + runs via `gh`, issues #92/#29 and PR #97 via `gh`.

Classification rule (from the task): `verified|partial|unverified|defective|owner-blocked`, automated vs real-world evidence kept separate, closed issue ≠ complete. I applied a stricter bar than "tests green": `verified` requires recorded runtime evidence of the core behaviour, not just integration. That is why only `development-architect-lease` (dev watchdog, live epochs 6→9 with a drill) qualifies, and it is explicitly not product capability.

Checks re-run in this bare worktree (no `node_modules`, no installs made): `openspec validate --all --strict` → 44/44; `npm run check` → 2020 tests, 1972 pass / 0 fail / 48 skipped (skips = Vite/React/Ink-absent paths); spot runs for controller+eligible+sandbox (96 pass), web sections-live/review (14 pass, 4 react-dom skips), website landing (12/12), watchdog Python suite (169 OK). GitHub CI at baseline is green (runs `49006453287`, `49003026105`). The 48 local skips are therefore a worktree artefact, not product failures — but they do expose the `repository-build` spec drift (Finding F3).

What I did **not** do: run the packaged SEA end-to-end (would need `npm ci` + Node 26 build in a scratch home; the audit scope is read-only plus evidence writes), exercise any provider with real credentials, browse with a real engine, or touch the M10-06 worktree beyond reading its status/diff. Those gaps are stated as gaps, not filled.

## 2. Findings

### F1 — M10-06 (`worker-sandbox`) is the one real defect in the integrated build

The class of bug is already understood and partly fixed: EGM review found the read-write `~/.tokeneconomizer` mount let a sandboxed agent replace host-executed `bin/te`; `572114f` made that bind read-only, and the fix **is** on `docs/foundation` (`resolveTokenEconomizerBinds` in `packages/devweft/src/execution/index.ts`). The older sibling — OpenCode's cache `bin/` (`rg`, `opencode-pty`) inside writable agent folders — is **not** fixed on foundation: `grep protectedPaths` over foundation `sandbox/index.ts` + `execution/index.ts` returns nothing, and `merge-base --is-ancestor dd376b4 HEAD` is false.

The fix branch (`task/m10-06-protected-exec-paths`, tip `7250371`, commit `dd376b4` + lint follow-up) is complete-looking: bwrap re-bind read-only after writable mounts, Seatbelt trailing deny-write, Windows-L0 advisory, doctor reporting, 12 files / +921. PR #97 (draft, "CI only") carries it with all 5 checks green. But integration is blocked three ways, all recorded, none worked around:

- **OA-20:** REVIEW claim `f7f40df3` is held by primary session `92f67aac` (errored/quota). Only the holder can release; recovery 2/2 exhausted; watchdog ESCALATE re-acked repeatedly on 2026-12-12. This audit did not revive, replace or force anything.
- **Uncommitted test:** the macOS Seatbelt protected-bin proof (+53 lines in `sandbox.test.ts`) exists only as dirty worktree state in `/home/sadi/Projects/DevWeft-worktrees/m10-06-protected-exec-paths`. It is **not** in PR #97. The epoch-5 pre-review note is honest about this ("1932 pass with uncommitted sandbox test… Do not merge until claim released and architect reviews").
- **No archived change:** `m10-06-protected-exec-paths` has no archive entry on foundation (grep of archive listing: m10-01…05 only).

Classification consequence: ROADMAP rows 2 and 5 and the `worker-sandbox` spec row cannot be better than `partial`/`defective` until this lands. Any external claim that "sandbox host-execution paths are protected" would currently be false for the OpenCode cache path.

### F2 — Nothing is release-verified; three owner gates hold code that is done

`git tag` and `gh release list` are both empty. The code for releases 0.1/0.2/0.3 is integrated (issues #29/#39/#49 histories confirm), but:

- **#29 / OA-11 (release 0.1, scenarios 8–10):** open, `status:awaiting-owner`. Owner comment (2026-12-09) records code merged (`7cef225`), gate commands defined, and the blocker precisely: owner must run scenarios and attach evidence, then tag/publish. Scenarios 8/10 also needed M1-14 overlay entries — since integrated as code, still owner-run as acceptance.
- **OA-15 (0.2, scenarios 1–4, #39 closed for code)** and **OA-17 (0.3, scenarios 6–7, #49 closed for code):** open owner runbooks. Scenario 7's real-browser half additionally needs the OA-14 engine exercised for real (Playwright is approved and pinned `1.65.2` optional; Lightpanda remains OA-9).

This matches ROADMAP's own "still required" column, so the matrix is not contradicting the project — it is confirming it with file-level evidence. The risk is presentational, not technical: status prose like "42/42… gates green" can be misread as release readiness. The runbooks (`RELEASE-0.1/0.2/0.3-RUNBOOK.md`) are clear-eyed and should stay the only acceptance path.

### F3 — `repository-build` spec claim is defective (docs-vs-reality drift)

`openspec/specs/repository-build/spec.md` requires tests to run on Node 24 "with no installed packages" — fresh clone, `npm test`, no `npm install`. That was true for the zero-dependency core and remains true for `packages/devweft` unit tests run directly (`node --test …`). It is false for the workspace as shipped: `packages/web/package.json` (React 19, Vite, motion, markdown-it…), `packages/website/package.json` (React/Vite), and `packages/devweft/package.json` (Ink 8, React, optional Playwright) all declare dependencies, CI runs `npm ci` first, and this audit's bare-worktree `npm run check` skipped 48 tests for exactly that reason. The spec needs an OpenSpec correction (core install-free tests vs workspace packages requiring install), via `IMPL-AUDIT-02`. Not a code defect; a claim defect — but claims are what audits are for.

### F4 — Two `remote` modules, two capabilities (naming hazard)

`packages/devweft/src/remote/remote.ts` is the **git** remote (`checkPush`, DW-014). The **remote-access** capability (DW-019, paired sessions over a private transport) lives in `cli/remote-access.ts` + `api/` + store remote-session tests. Both are integrated; only the latter is near-unverified (off by default, transport undecided, no real session). Task briefs should always give paths. No rename recommended without an OpenSpec change — flagging only.

### F5 — CI: green now, with one honest scar and two coverage holes

Current: latest completed `docs/foundation` runs succeed across all jobs (`check` incl. web/website tests+builds, licence gate, secret scan, OpenSpec 1.16.1 strict; `typecheck`; `sea` smoke; `sandbox-os` macOS+Windows incl. real keychain/DPAPI/ACL tests). The one failure in the recent window (`48953664606`) was Lint-only (4 unused imports in `cli/index.ts`/`web/main.tsx`), fixed by `6a22bde` before the website/OA commits — correctly classified here as closed, not current. Annotations also show Node-20-deprecation warnings on pinned actions — cosmetic, track upstream.

Holes: (a) the **watchdog Python suite (169 tests) is not in CI** — the strongest dev-runtime evidence has no regression gate; (b) **`openspec validate` proves structure, not truth** — F3's defective requirement validates green. Acceptance evidence (SEA install/rollback, real providers/browsers) is owner-run by design and cannot be CI'd away, but (a) is cheap to close (`IMPL-AUDIT-04`).

### F6 — False-complete patterns checked (closed milestones)

Per instructions I treated closures sceptically. Spot-checks found the practice mostly honest: #39/#49 closed with runbooks + OA-15/OA-17 explicitly left open (code-complete ≠ release-complete, stated in OA-15); #29 correctly **still open** despite code merge; #91–#107 closures each carry integration commits, archive names and test counts in status. Two softer risks: (1) `PROJECT-STATUS.md` historical test/spec totals (35→45 across dated entries) read as current if skimmed — annotate, don't rewrite history (`IMPL-AUDIT-07`); (2) website "#106 closed" means code integrated, while ROADMAP row 9 still requires owner publication — the matrix keeps `owner-blocked` so the closure is not overstated.

### F7 — Evidence quality is good where it exists; the pattern to copy

Best-in-repo evidence habits worth preserving: gate scripts (`sandbox_gate.mjs`, `browser_gate.mjs`, `eligibility_gate.mjs`…) kept beside claims; EGM proof reports used as M10-02 parser fixtures (provenance, not just prose); failover drill with disposable sessions + recorded side-effect defect; M10-06 pre-review that explicitly refuses to finish the REVIEW task. Weakest: browser (adapter tests + gate script, no recorded real-site result) and git-remote (bare-repo tests, no recorded real push) — both honest in code, both needing one real run each (`IMPL-AUDIT-05`, and the push leg inside `IMPL-AUDIT-03`).

## 3. Suggested next tasks (for the architect to schedule; none started here)

| Id | Title | Scope sketch | Unblocks |
|---|---|---|---|
| `IMPL-AUDIT-01` | Integrate M10-06 (REVIEW `f7f40df3`) | After OA-20 release: review branch diff incl. uncommitted Seatbelt test (commit it in-worktree first), re-run sandbox suites, archive `m10-06-protected-exec-paths`, merge, close #92, close/retire PR #97. Architect-owned REVIEW; worker correction only. | F1; ROADMAP rows 2/4/5; `worker-sandbox` |
| `IMPL-AUDIT-02` | Correct `repository-build` spec install claim | OpenSpec change: split install-free core tests from workspace packages requiring `npm ci`; update Purpose/requirements + scenarios; archive. Docs/spec only. | F3 |
| `IMPL-AUDIT-03` | Packaged acceptance evidence pack (owner-run) | Prepare ephemeral evidence bundle for OA-11 scenarios 8–10 (+ first real `checkPush` push, packaged TUI/web interaction pass): scratch-home scripts, expected-output checklist, attachment template for #29. Owner executes; agents do not tag/publish. | Rows 1, 6, 7, 8, 10; OA-11, OA-15, OA-17 inputs |
| `IMPL-AUDIT-04` | Gate the watchdog tests in CI | Add `python3 -m unittest scripts.ops.test_devweft_watchdog` (169 tests) as a CI step/job; keep zero-token deterministic property. | F5(a); row 3 |
| `IMPL-AUDIT-05` | Browser real-site evidence run | Loopback-fixture + one local real-Chromium run via Playwright adapter: capability routing, allowlist abort, screenshot/PDF evidence hashes; attach to OA-17 pack. No Lightpanda (OA-9). | `browser-manager`, `test-evidence`; OA-17 scenario 7 |
| `IMPL-AUDIT-06` | Release-gate output refresh | Re-run release gate commands; record current bundled-component counts (web manifest now first) superseding #29's "0 bundled" note; confirm SBOM/notices freshness. Report only. | Row 8; #29 evidence |
| `IMPL-AUDIT-07` | Status-count annotation pass | Annotate dated spec/test totals in PROJECT-STATUS/handover excerpts and the stale "32 living specs" lines (ROADMAP M0 row, DEVELOPMENT-PLAN) as historical; link-check pass after `IMPL-AUDIT-03`. Architect docs task. | Row 10 |
| `IMPL-AUDIT-08` | Website publish checklist | Absolute `og:url`/`og:image` values, host choice per DEPLOY.md, post-publish visual check list. Owner publishes; agents prepare only. | Row 9; `website` spec |

Owner-blocked items needing no task, just owner action: OA-20 (release `f7f40df3` when primary can run), OA-11/OA-15/OA-17 scenario runs + tagging, website publication, OA-19 Mermaid licence decision, OA-9 bundle (signing, SkillSpector, Lightpanda, transports, keychain edges), OA-21 optional, OA-4 ruleset/token optional.

## 4. Limits of this audit

Single baseline (`ccc1da3`), single worktree, no `npm ci` performed (CI evidence taken from `gh` run records, dated above). Test pass counts for un-run files are cited from status/integration records and labelled as records, not re-runs. macOS/Windows behaviours are assessed from CI jobs and code, not from local runs (this host is Linux). If the architect re-runs `npm ci` in a scratch copy, the 48 dependency-skips should collapse to the SEA/Vite-only skips already documented in test output.
