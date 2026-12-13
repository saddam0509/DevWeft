# DevWeft — Independent Architecture, Product-Experience & Requirements Audit

**Task:** Agent Manager `210d1e6f` (IMPL R-A01, MM-10) · **Date:** 2026-12-13 · **Baseline:** `docs/foundation` @ `f9afcdf` ("docs(planning): persist owner master mandate as MASTER-PROGRAMME") — verified `git log -1 --oneline` = `f9afcdf` before work.

**Scope:** Per-capability classification against living OpenSpec specs (46), `ROADMAP.md`, `MASTER-PROGRAMME.md`, `PROJECT-STATUS.md`, `OWNER-ACTIONS.md`, and recorded code/evidence. Covers at least: core serve/store/scheduler; sandbox (incl. OA-20 Linux-only note for M10-06); providers/gateway; knowledge/skills; web UI; TUI; website; SEA packaging; watchdog/lease; continuous scheduling. Cross-checks claims against tests and evidence folders; CI vs local vs unverified are marked separately.

**Out of scope (per task):** fixing defects; OpenSpec product changes; committing/pushing; editing ADRs/status/handover/MASTER files; inventing new requirements. This report lives only in `docs/research/evidence/` and is not authoritative over those files.

**Independent re-verification this audit (today, this worktree):**

| Check | Result |
|---|---|
| `git log --oneline -1` | `f9afcdf docs(planning): persist owner master mandate…` |
| `openspec validate --all --strict` | **46 passed, 0 failed** (structure only — proves specs parse, not behaviour) |
| `grep protectedPaths` in `packages/devweft/src/sandbox/` + `execution/` | **no hits** (M10-06 not integrated) |
| `git merge-base --is-ancestor dd376b4 HEAD` | **false** (exit 1) — M10-06 fix commit not on foundation |
| `git tag` | **empty** — no tagged release |
| `gh issue list --state open` | **#112** (M17 website premium vibe), **#92** (M10-06 sandbox), **#29** (M1-13 release 0.1 gate) |
| `gh pr list --state open` | **#97 DRAFT** (M10-06 CI-only carrier, `task/m10-06-protected-exec-paths`) |
| Living specs on disk | `ls openspec/specs/` = **46**; `openspec/changes/` contains only `archive/` (app-e2e drafts D1/D2/D4 are **not** present in this tree — they were opened in their own evidence pack, not archived) |

No `npm ci`, no test suites re-run, no live serve/browser execution in this audit — classifications rest on recorded evidence packs plus the re-verifications above. CI state is read from recorded run IDs in the prior matrix and `PROJECT-STATUS.md`, not re-executed.

---

## 1. Classification key

Task classes, with the prior matrix's release-acceptance bar applied:

| Class | Meaning |
|---|---|
| **Implemented & verified** | Integrated on `docs/foundation` **and** automated tests green **and** recorded real-world/runtime evidence for the core behaviour (incl. packaged/install evidence where the capability *is* packaging). |
| **Implemented, unverified** | Code/spec exists and is integrated, but the defining runtime path has only fixture/fake/stub evidence, or no recorded runtime run. |
| **Specced only** | Living spec exists; implementation absent, partial, or unreachable in the shipped distribution. |
| **Defective / blocked** | A claim in code/spec/docs is contradicted by evidence, or a known security hole is present in the integrated build, or an owner-action blocker prevents the acceptance step (OA/issue cited). |
| **Missing / aspirational** | No living spec and no implementation; described only in prose, mandate, or roadmap intent. |

Automated evidence (CI / local test runs) and real-world evidence (packaged runs, real providers/browsers, owner scenarios) are kept separate throughout. A closed GitHub issue is never treated as proof of completeness. `CI`, `LOCAL`, `UNVERIFIED` tags mark each evidence column.

---

## 2. Summary counts

**Living specs (46):** Implemented & verified **1** (`development-architect-lease`, dev-tooling scope only — see §3.9 note; this is dev infrastructure, not shipped product) · Implemented, unverified **2** (`local-models`, `remote-access` — unchanged from prior matrix) · Specced only **1** (`website` publication aspect is owner-blocked; code is implemented — counted under Defective/blocked below for the publication claim) · Defective/blocked **2** (`worker-sandbox` with the OA-20 Linux-only hole, and `website` publication) · Implemented, unverified-but-integrated (partial in prior matrix terms) **40** — the prior matrix's `partial` bucket maps to *Implemented, unverified* here except where today's evidence (app-e2e, continuous-sched, SEA packs) now qualifies as *Implemented & verified* at the capability-slice level (§3). **Total 46.**

Two slices are newly *Implemented & verified* today at slice level (not whole-spec): **(a)** packaged SEA install + upgrade/rollback (§3.8) and **(b)** continuous-scheduling blocker-isolation + empty-queue classification (§3.10). Neither marks a release accepted — `git tag` is still empty.

**ROADMAP rows (10):** verified **0** (no row reaches packaged-install + owner-scenario acceptance) · partial/implemented-unverified **8** · owner-blocked **1** (website publication; code implemented) · defective sub-parts in rows 2 and 5 (M10-06, OA-20) · row 8 owner-blocked sub-part (tag/publish/signing).

**Releases accepted:** **none.** `git tag` empty; OA-11 (0.1, #29), OA-15 (0.2), OA-17 (0.3) scenario runs, tagging and publication remain outstanding owner actions.

**MASTER gates (A–H, `MASTER-PROGRAMME.md` §3):** A dev operational reliability — **open, but the #111 handback deadlock is closed** (evidence §3.9); B repository integrity — **open** (202 local branches / 183 worktrees recorded 2026-12-13 per programme; claim review `f7f40df3` still held); C core product functionality — **open, `worker-sandbox` defective** (OA-20); D brand/UX — **open** (supplied brand persisted at `74196d4`, not yet applied as a system — R-G01 is P0 Ready); E local installed product — **open** (only isolated `/tmp` installs exist; R-K01 P0 Ready); F end-to-end acceptance — **open**; G security — **partial** (BLA rejected with evidence; baseline review R-M01 Ready, not run); H docs/release readiness — **open**.

---

## 3. Per-capability classification

### 3.1 Core serve / store / scheduler

| Capability (spec) | Class | Evidence |
|---|---|---|
| `store` (14 reqs) — durable `node:sqlite` store, migrations, fenced leases, events | **Implemented, unverified** (integrated; packaged acceptance outstanding) | `packages/devweft/src/store/` — deepest suite in repo (20 test files per prior matrix). LOCAL + CI green at integration. Real durable use on owner's machine during development. No packaged-binary disposable-repo restart acceptance recorded; `app-e2e` restart-persistence check passed on source/SEA run (project+task persist across SIGTERM/restart) — strengthens, does not close OA-11. → §5 R-2. |
| `task-lifecycle` (16 reqs) — task contract, state machine, scheduler tick, review queue, MCP task tools | **Implemented, unverified** | `store/` + `controller/` + `cli/` + `mcp/`. Integrated M1-06/09/11/12. Every real wave delivery drove this lifecycle. Packaged scenario 8/10 pass = OA-11. |
| `controller` / `controller-recovery` — scheduler, restart reconciliation, stale-writer refusal | **Implemented, unverified** | `packages/devweft/src/controller/`. Hosted check: fence-inside-transaction + gone/live/ambiguous restart cases are unit-covered (M1-12). Live `serve` reconciliation beyond the continuous-sched run (§3.10) not separately recorded. |
| `client-api` — loopback admission, error envelope, SSE `Last-Event-ID` | **Implemented, unverified** | `packages/devweft/src/api/` over `node:http`, 127.0.0.1 only. CI + local tests. `app-e2e` proved loopback-only bind + token auth on packaged binary (401 unauthenticated, 600-mode token file) — real runtime evidence for admission; SSE resume exercised only via tests. |
| `cli` — `serve/status/tasks/logs -f/doctor/config` | **Implemented, unverified** (partial slice verified) | `packages/devweft/src/cli/` + `main.ts`. `app-e2e` check #2–#4, #22–#24: `version/help/doctor/serve/project/task` all PASS on packaged SEA binary vs isolated home. Defect D3 (papercut): `task status --project` usage error, recorded, no draft opened. Defect D2 (501 on `about --licences` in SEA) is §3.8, not CLI logic. |
| `configuration` — JSON user+project files, tighten-only widening refused, validate-before-write | **Implemented, unverified** | `packages/devweft/src/config/`. Integrated M1-03b. CLI `config get/set/unset/explain` via API (M1-11). No first-run packaged config-acceptance run recorded. |
| `platform` — per-OS data roots, `DEVWEFT_HOME` override, doctor registry | **Implemented, unverified** | `packages/devweft/src/platform/`. `app-e2e` doctor PASS (Tier 1, L0/L1/L2, isolated-home paths) on packaged binary. macOS/Windows roots unit-proven via injected env/OS (Linux host cannot prove real-OS roots — CI `sandbox-os` covers sandbox, not roots; honestly UNVERIFIED for real macOS/Windows). |
| `logging` — JSON-lines, redactor, rotation | **Implemented, unverified** | `packages/devweft/src/log/`. Redactor gate shapes tested. `logs -f` full-history-then-live exercised in tests; packaged log-view PASS in `app-e2e` #15. |

### 3.2 Sandbox (incl. OA-20 Linux-only note for M10-06)

| Capability (spec) | Class | Evidence |
|---|---|---|
| `worker-sandbox` (18 reqs) — L0/L1/L2, bwrap (Linux), Seatbelt (macOS), Windows L0 | **Defective / blocked (OA-20, #92, PR #97)** | `packages/devweft/src/sandbox/index.ts` + binds in `execution/index.ts`. **Re-verified today:** `grep protectedPaths` over `sandbox/` + `execution/` returns **no hits**; `dd376b4` is **not** an ancestor of `f9afcdf`; no `m10-06` archive entry. The TE read-only fix (`572114f`, `resolveTokenEconomizerBinds`) *is* on foundation; the sibling OpenCode-cache-bin hole (`~/.cache/opencode/bin/rg`, `opencode-pty` inside writable agent folders) is **not**. A sandboxed agent can still overwrite a host-executed binary in the integrated build. Fix branch `task/m10-06-protected-exec-paths` (tip `7250371`, `dd376b4` + lint) is carried by DRAFT PR #97 (all 5 checks green, CI only). One macOS Seatbelt proof test (+53 lines) remains **uncommitted** in its worktree and absent from PR #97. REVIEW `f7f40df3` is held by session `92f67aac` (errored/quota) — only the holder can release; recovery 2/2 exhausted. **OA-20 Linux-only note:** the M10-06 design protects Linux (bwrap re-bind) and macOS (Seatbelt deny-write) paths; Windows L0 protection is advisory-only by design in M10-06 — real Windows host-path protection needs a separate change beyond OA-20. Do not claim "host-executed paths are protected" cross-platform. **This is the single real security defect in the integrated build.** → §5 R-1. |
| `worker-execution` (20 reqs) — `ExecutionBackend`, process + agent-manager adapters, MCP host | **Implemented, unverified** (sandbox sub-defect above applies) | `packages/devweft/src/execution/` (+ `execution/agentmanager/`). Integrated M1-10/M2-07. Real workers launched daily; M8-06 proved real OpenCode-under-home start inside L1. Packaged free-provider e2e + resource measurement = OA-11/15. `app-e2e` #32: free OpenCode route execution **SKIP** (would spend quota) — honestly recorded, not claimed. |

### 3.3 Providers / gateway

| Capability (spec) | Class | Evidence |
|---|---|---|
| `provider-catalogue` — three-layer (snapshot/live/overlay), opt-in refresh | **Implemented, unverified** | `packages/devweft/src/catalogue/` + store migration 4. Integrated M2-01. Refresh off by default, destination registered, never called in tests. No owner-supplied snapshot exercised on a packaged install → OA-11 first-run pass. `app-e2e` #25: `provider list`/`model list` exit 1 with opt-in instructions by design. |
| `provider-eligibility` — pure `eligible()`, unknown price = paid, training consent, deny-wins | **Implemented, unverified** | `packages/devweft/src/models/index.ts` (`eligible()` L123). Gate-proven (`eligibility_gate.mjs` 23/23 at Point 1, ported). No packaged-eligibility acceptance run. |
| `provider-accounts` — accounts, limit readers, no same-provider failover | **Implemented, unverified** | `packages/devweft/src/models/` + store migration 5. Integrated M2-03. `provider-badcred-2026-12-13/` (17/17, loopback fake provider) proves 401/403 refusal live; hosted-provider cells UNVERIFIED. |
| `merit-ranking` — rank eligible only | **Implemented, unverified** | `packages/devweft/src/ranking/index.ts` (`rank()` L119, `meetsCapability()` L72). Integrated M2-04. Single test file — thin but adequate. |
| `key-vault` — encrypted vault, locked/bad-cred refusal | **Implemented, unverified** (strengthened) | `vault-failure-matrix-2026-12-13/` 18/18 (locked/empty/wrong-passphrase/corrupt/outage across port/service/HTTP/real `serve`+CLI); `app-e2e` #13 locked-vault UI PASS + CLI `(no vault keys)`. Linux encrypted-file fallback exercised directly; macOS keychain / Windows DPAPI are **CI-only** (draft PR #90 era) — real-OS cells UNVERIFIED locally. |
| `setup-discovery` (6 reqs) — agent/gateway/server detection, connection test | **Implemented, unverified** (real slice) | `packages/devweft/src/discovery/`. Real slice: found owner's OmniRoute at `127.0.0.1:8080` from OpenCode config, key names only (M9-03, PRIMARY record). `app-e2e` #10/#11 Providers + Setup Detect PASS on packaged binary. First-run wizard acceptance still OA-11. |
| `recipes` — starter recipes, confirmed overlay writes | **Implemented, unverified** | `GET /v1/task-templates` kin; M9-05. `app-e2e` #14 Recipes list + CLI `recipe list/show/plan` OK. |
| `roles` (3 reqs) — role assignment, ranked-default preview | **Implemented, unverified** | `packages/devweft/src/roles/` + `PUT /v1/roles` + web roles view. `app-e2e` #12 Roles PASS (6 cards, blocked preview). |
| `device-profile` / `local-models` | `device-profile` **Implemented, unverified**; `local-models` **Implemented, unverified** (runtime UNVERIFIED) | `local-models` runtime path has no recorded real-device-model run (prior matrix `unverified`; unchanged today). `app-e2e` #10 shows Ollama reachable + model listed as catalogue data only — not a device-model inference run. Do not claim local inference works. |
| Provider gateway (ADR-015, Magpie first adapter) | **Implemented, unverified** | Read-only OmniRoute route-evidence adapter integrated (M2-05). `app-e2e` #10: OmniRoute "Needs a key", Magpie not reachable — honest detection, not a live gateway call. No packaged gateway e2e. |

### 3.4 Knowledge / skills

| Capability (spec) | Class | Evidence |
|---|---|---|
| `knowledge-index` (ADR-025) — XERJ/Graphify adapters behind a port | **Implemented, unverified** | `packages/devweft/src/knowledge/` (`createKnowledgeIndex()` L28). Integrated M3. `knowledge_gate.mjs` exists. `app-e2e` #24 `knowledge search` → `(no results)` on empty pack — proves the path runs, not retrieval quality. Large-repo / `.gitignore` / ranking-quality edges listed untested in prior matrix; unchanged. OA-9 (XERJ/Graphify install decision) still parked. |
| `knowledge-search` — MCP `knowledge_search` tool (redacted identifiers) | **Implemented, unverified** | `packages/devweft/src/mcp/knowledge-search.test.ts` — `capability()`/`makeWorld()` test harness present. Integrated. No packaged MCP-search run recorded. |
| `skill-intake` (18 reqs) — quarantine/inspect/decide, scanners | **Implemented, unverified** (scanner engine UNVERIFIED) | `packages/devweft/src/skills/` (`intake/inspect/decisions/scanners/sealed-scanner`). Integrated M3-03/04. **SkillSpector not installed (OA-9)** — sealed-scanner port exists, engine proof outstanding; SARIF/licence-detection edge cases untested. Do not claim scanner-backed findings are produced. |
| `skill-registry` (12 reqs) — pin/revoke/rollback | **Implemented, unverified** | `skills/registry.ts` + store migration 10. Integrated M3-05. Long-lived registry on a real skill corpus unproven. |
| `agent-plugins` / `plugin-host` / `plugin-intake` — discovery, consent-gated install, TE/EGM | **Implemented, unverified** | `agentplugins/`, `plugins/host.ts`. TE `~/.tokeneconomizer` read-only fix (`572114f`) is on foundation; the OpenCode-cache sibling is the §3.2 defect. EGM headless proof (495 s, 18 turns, `egm-proof/`) is strong dev evidence. Real-workflow consent/scope/duplicate-hooks audit **not completed**. OA-21 optional Grok user-scope enablement — correctly left as-is. |
| `egm-review` — EGM review step | **Implemented, unverified** | `egmreview/` integrated M10-02. EGM proof report used as parser fixture (provenance recorded). |
| `specialist-integrations` (10 reqs) — one shared plugin host | **Implemented, unverified** | `packages/devweft/src/specialists/` + `plugins/host.ts` matching. Integrated M7-04/04b. **Fixture specialist only** (`fixture-plugin.ts`) — no real design/research/media/security plugin activation recorded. Trial with first approved specialist still owed. |
| `browser-manager` (ADR-026) — Playwright adapter, origin allowlist | **Implemented, unverified** (strengthened; OA-17 outstanding) | `browser/browser.ts`, `browser/playwright/`, `evidence/`. `browser-real-run-2026-12-13/` 16/16 (real Chromium, `example.com` via approved origin, allowlist `prodHits=0`, sha256 PNGs) + `browser-interact-2026-12-13/` 15/15 (packaged SEA hosted-UI clicks) close the *evidence* gaps. In-product adapter driving an **external target** (OA-17 scenario 7), Firefox/WebKit, and click/form through the adapter (vs hosted UI) remain UNVERIFIED. Lightpanda stays OA-9. |
| `test-evidence` (6 reqs) — hash-store, tamper/redact | **Implemented, unverified** | `packages/devweft/src/evidence/`. `evidence.test.ts` (hash/tamper/redact). Installed e2e evidence workflow outstanding (ROADMAP row 5). |

### 3.5 Web UI

| Capability (spec) | Class | Evidence |
|---|---|---|
| `web-ui` (60 reqs — largest spec) — Control Center, task boards, providers, review, settings/doctor | **Implemented, unverified** (packaged interaction slice verified) | `packages/web/src/` served by `serve.ts` behind admission; SEA embeds built assets. 39 test files incl. a11y, sections-live, review-workflow, settings/doctor. **Packaged slice verified:** `app-e2e` #6–#21 (13 sections, palette Ctrl/⌘K, 15/15 Tab stops, mobile 390px render) + `browser-interact` 15/15 on the packaged SEA app (`/tmp/devweft-sea-reinstall-sadi/bin/devweft`, desktop + 390px: navigation, search fill/clear, dialog fill-then-cancel, Setup *Rescan*; 0 failed requests, 0 console errors). **Defect D1:** Tasks view crashes with raw HTTP 400 (`project query parameter is required`) when no project is selected — first-run empty state unreachable; OpenSpec draft opened in `app-e2e` pack, **not archived and not present in this tree** (`openspec/changes/` has only `archive/` today). Defect D2 (About/licences 501 in SEA) is §3.8. Still outstanding: keyboard/resize on packaged build, Firefox/Safari, screen-reader pass, long-log performance. MM-14 redesign (R-…) not started — supplied brand not yet applied (§3.7, §5). |
| `project-onboarding` — first-run deep-link, setup bypass | **Implemented, unverified** | Wave-12 onboarding deep-link (`setup-model.ts`, `dashboard-view.tsx`). `app-e2e` #6 onboarding state PASS. |

### 3.6 TUI

| Capability (spec) | Class | Evidence |
|---|---|---|
| `tui` (22 reqs) — Ink mission control, bounded views, setup palette | **Implemented, unverified** (PTY slice verified; non-TTY defect open) | `packages/devweft/src/tui/`. Tests: `app/model/setup/learning` + `pure.ts` Ink-free boundary. **Packaged slice verified:** `app-e2e` #26 — real PTY (`pty.fork`): header counters, tabs, task `t1 ready`, detail pane, keyboard nav (↓/Enter), Ctrl-C exit 0. **Defect D4:** non-TTY `tui` streams raw event lines forever (timeout-killed twice); help promises "degrades to plain lines when not a TTY" — scripts/CI cannot use it one-shot. Draft opened in `app-e2e` pack, **not archived**. Real-terminal resize/paste on packaged build and Windows/macOS terminals UNVERIFIED (Linux PTY only). MM-15 Mission Control redesign not started. |

### 3.7 Website

| Capability (spec) | Class | Evidence |
|---|---|---|
| `website` (7 reqs) — marketing package `@devweft/website`, SVG brand, explainer routes | **Defective / blocked (publication)** — code Implemented, unverified; publication owner-blocked | `packages/website/`. Code integrated through M16 depth pass (#110; archive `2026-12-13-website-depth-pass`, merge `4e327aa`). Gates recorded: `website:test` 73/73, `website:build` green (M16), local preview `http://127.0.0.1:4173/` 200. **No published URL exists** — `website-publish-checklist-2026-12-13/` is PREP ONLY ("nothing below has been published"). Owner publication to a free static host is the blocker (ROADMAP row 9; MM-16/R-D02 review `5dced3dc` still in Review). Brand note: site currently uses the M14 pine/ochre direction, **not** the owner-supplied brand persisted at `74196d4`; reconciliation is R-G01 (P0, MM-12). Do not present the preview as the published site. |
| (`DESIGN.md` supplied brand, `74196d4`) | **Missing / aspirational** as an applied system | Owner-supplied brand guide/logo landed in-repo today; no shared tokens applied to website/Web UI/TUI yet. R-G01 OpenSpec is the P0 path; until it archives, MM-12/MM-14/MM-15/MM-16 brand work is aspirational. |

### 3.8 SEA packaging

| Capability (spec) | Class | Evidence |
|---|---|---|
| `repository-build` — install-free core tests vs workspace `npm ci`, typecheck/lint gates | **Implemented, unverified** (spec claim corrected) | Spec claim defect closed by AUDIT-02 (archived `2026-12-13-audit-repository-build-install-claim`, `1c7e948`): Requirement 1 now scopes the no-install guarantee to `packages/devweft` core unit tests. Capability stays partial because packaged release acceptance (ROADMAP row 8) is outstanding. |
| `third-party-transparency` (12 reqs) — notices, SBOM, licence gate, `about --licences` | **Defective in packaged distribution (D2) / blocked (OA-19)** | Gate itself PASS (AUTOMATED): `release-gate-refresh-2026-12-13/` — `node scripts/release.ts check` green, 54 bundled components, deterministic tarball (AUDIT-06); CI licence + secret-scan steps green. **Packaged defect D2:** `app-e2e` #19 — Web About `GET /v1/about/licences` → HTTP 501 "write handler not wired"; CLI `about --licences` exit 1 (`no THIRD-PARTY-NOTICES.md found`). Root cause verified in source: both paths resolve notices from `import.meta.url` on the filesystem (`cli/about.ts:defaultNoticesDir`, `cli/serve.ts:4586` seam); SEA embeds only web-dist assets, so the file is absent in the binary. **This fails in exactly the distribution the gate exists to certify.** Draft opened in `app-e2e` pack, not archived; subsequent SEA packs (`sea-notices-retest-2026-12-13/`, `ubuntu-sea-reinstall-2026-12-13/EVIDENCE.md`) record later states — architect should confirm D2 closure against the current tree before claiming transparency works packaged. OA-19 (Mermaid EPL/GPL/MPL exceptions, owner-only) remains open, non-blocking (diagrams ship as source). |
| SEA build / install / upgrade / rollback (`scripts/sea.ts`, Node 26) | **Implemented & verified** (unsigned local slice; not a release) | `sea-upgrade-rollback-2026-12-13/` **PASS**: fresh isolated install of binary A, in-place upgrade to B preserving `DEVWEFT_HOME`, rollback to A; `serve` + `version` proved at A, B and rolled-back A (sha256-verified, no web-dist files beside binary). `app-e2e` built fresh SEA `5c007519…` (155,685,744 B, unsigned) and ran 24/30 checks before the D-flagged defects. `ubuntu-packaged-install-2026-12-12/EVIDENCE.md` + `ubuntu-sea-reinstall-2026-12-13/EVIDENCE.md` record Ubuntu paths. **Limits:** unsigned; code signing is OA-9 owner-held; macOS/Windows SEA evidence is CI `sea` smoke only; this is **not** the R-K01 `~/.local` user-local install (MM-17 P0 still Ready — only `/tmp` isolated installs exist). |
| `remote-access` (DW-019) — paired sessions over private transport | **Implemented, unverified** (transport UNVERIFIED) | `cli/remote-access.ts` + `api/` + store remote-session tests. Integrated, off by default. **No real private-transport session ever recorded**; transport choice is OA-9 (SSH/WireGuard/Headscale/Tailscale). Naming hazard (prior matrix F4, still current): `src/remote/remote.ts` is **git-remote** (DW-014, `checkPush`); remote-access lives elsewhere. Cite paths, never bare "remote". |
| `git-remote` (DW-014) — `checkPush`-gated push | **Implemented, unverified** (network/GitHub push UNVERIFIED) | `git-remote-push-2026-12-13/` 16/16: first real `checkPush` push through the installed binary to a disposable **local bare remote** (protected-branch/missing-path/no-remote refusals as store events). Network/GitHub push still unproven by design. Class moved `unverified` → `partial` in prior matrix; task class here = Implemented, unverified for the network half. |

### 3.9 Watchdog / lease (dev infrastructure + product leadership — do not conflate)

| Capability (spec) | Class | Evidence |
|---|---|---|
| `development-architect-lease` (dev watchdog: `scripts/ops/devweft_watchdog.py`, single-lease file) | **Implemented & verified** (dev-tooling scope only) | Strongest runtime evidence in repo. Failover drill 2026-12-10 (`agent-manager-architect-failover.md`); cooperative transfers epochs 6→9→10 observed live; native Grok cutover 2026-12-12 (epoch 9 ack, `f1c1843a`). **#111 handback-deadlock fix integrated today:** `43946ee` + merge `60d4d6e`, archive `2026-12-13-ops-watchdog-handback-recovery`; suite **198/198**; `openspec validate --all --strict` 46/46; live watchdog restarted pid 591068 with matching `source_sha256`; automatic Codex probe→verify→handback to epoch **10** (Codex acked) with **no manual `lease handover`** (`PROJECT-STATUS.md` Latest 2026-12-13). Evidence: `watchdog-handback-recovery-2026-12-13/PRE-FIX-LIVE.json` + `POST-INTEGRATE-LIVE.json` (this tree). Residual per MASTER register: R-B01's design decides R-B02 (recovered-primary-`working` never probed — Backlog); R-B03 held-message detection (P2 Backlog); `lease check` from this worker session today reports holder `architect-backup-grok (f1c1843a)` at **epoch 13** (exit 3, "you are not the DevWeft architect") — consistent with live lease rotation, not a defect. |
| `architect-leadership` (product: per-project lease, merit succession) | **Implemented, unverified** | `packages/devweft/src/leadership/` + spec. Integrated M2-06. `leadership.test.ts` (store + controller). Product scenario 2 = OA-15. Distinct from dev watchdog above. |
| `ci-gates` — CI runs watchdog suite + `check/typecheck/sea/sandbox-os` | **Implemented, unverified** (spec) / **verified slice** (job runs) | New living spec (1 req) + `.github/workflows/ci.yml` `watchdog` job from archived `2026-12-13-ops-watchdog-ci-gate` (`1c7e948`). Wave runs `49022241702` (9 s) / `49022637756` (13 s): `watchdog` job **green**; run-level conclusion failure solely from the separate non-blocking `typecheck` job (`ExecutionHandle`/`__complete` errors in `cli/serve.test.ts`) — recorded honestly in prior matrix, fixed by `3313248` per Latest status; CI run on `3313248` all jobs success incl. typecheck (status record). This audit did not re-run CI. |

### 3.10 Continuous scheduling

| Capability (spec) | Class | Evidence |
|---|---|---|
| `continuous-scheduling` (8 reqs, DW-004/009/010) — work-conserving tick, blocker isolation, empty-queue classification, durable progress | **Implemented & verified** (live `serve` slice; packaged acceptance still open) | Spec integrated `d624071`/`cbfb18a` before the prior-matrix refresh. **Live evidence today:** `continuous-sched-evidence-2026-12-13/REPORT.md` — real `serve` (`node packages/devweft/src/main.ts serve`, isolated `DEVWEFT_HOME=/tmp/devweft-sched-evidence-sadi/`, fake runner via reviewed overlay, scratch git repo): independent + prereq tasks leased/launched (6 `attempt-launched`) while `blocked-child` stayed `draft` attempt 0 with `queue-blocker` events; three `queue-reconciled` events, final verdict `unresolved-dependencies` — never `complete` while a blocker outstanding. Unit tests cover restart-safety / cross-provider recovery / leadership transfer / dispatch-isolation. **Limits stated in that pack:** fake worker exits 0 without reporting → retry budget exhausts into `failed` (bounded recovery firing, not task success); no task reached `awaiting-review`; missing-dependency scenario uncreatable via CLI (refused at plan time) — unit-covered only. So the *scheduling semantics* are verified live; *task completion through a real free provider* is still OA-11/15. |
| `learning-support` (DW-021) — explanations store | **Implemented, unverified** | `app-e2e` #24: `learn explanation` → none stored on fresh pack. No distinct acceptance recorded. |

### 3.11 Remaining living specs (grouped; all integrated, none release-verified)

| Spec | Class | Note |
|---|---|---|
| `browser-manager` | Implemented, unverified | §3.4 (OA-17 outstanding). |
| `learning-support`, `task-templates` (3), `project-onboarding`, `setup-discovery` (6), `recipes`, `roles` (3), `key-vault`, `provider-accounts`, `provider-catalogue`, `provider-eligibility`, `merit-ranking` | Implemented, unverified | §3.1/§3.3/§3.4 rows above. |
| `agent-plugins`, `plugin-host`, `plugin-intake`, `egm-review`, `skill-intake` (18), `skill-registry` (12), `specialist-integrations` (10), `knowledge-index`, `knowledge-search`, `test-evidence` (6) | Implemented, unverified | §3.4. Scanner engine + real-specialist activation UNVERIFIED. |
| `repository-build`, `third-party-transparency` (12) | Implemented, unverified + **packaged defect D2** (§3.8) | Gate PASS automated; packaged licences broken at `app-e2e` baseline — confirm current-tree state before any external claim. |
| `local-models` | Implemented, unverified (runtime UNVERIFIED) | §3.3. No real-device inference run recorded. |
| `remote-access` | Implemented, unverified (transport UNVERIFIED, OA-9) | §3.8. |

No living spec is **Specced only** as a whole today: every one of the 46 has integrated code and tests. The two UNVERIFIED-runtime specs are `local-models` and `remote-access`; the one DEFECTIVE spec is `worker-sandbox`; `website` publication is owner-blocked defective-for-claim purposes. **Missing/aspirational** items are outside the living-spec set: applied supplied-brand system (MM-12), user-local `~/.local` install (MM-17), human-style E2E programme (MM-18), baseline security review (MM-19/R-M01), and the R-B02/R-B03 watchdog residuals — none has a living spec yet (§4).

---

## 4. MASTER-PROGRAMME reconciliation (MM-01…MM-20)

For each mandate requirement: does the programme's own verdict (`open`/`partial`) hold against evidence at `f9afcdf`? No new requirement is invented here.

| MM | Requirement (short) | Verdict at f9afcdf | Basis |
|---|---|---|---|
| MM-01 | One `AGENTS.md` instruction system | **Implemented & verified** (dev-scope) | `AGENTS.md` is the entry point; this worker followed it (lease, worktree, skills, graphify-first). Provider files reference it per programme. No contradiction found in this audit's reads. |
| MM-02 | Activation protocol on Claude/Codex/Grok | **Implemented, unverified** | Protocol runs daily (epochs 6→13 observed); Grok cutover #111 handback closed (§3.9). Formal three-runtime verification + instruction-revision ack = R-B04 (Backlog, depends R-B01). Conversation-resume Cursor→Grok remains a recorded unsupported limit. |
| MM-03 | Watchdog availability (priority, quota, persisted deadline, zero-token) | **Implemented & verified** with residuals | #111 fix (tried-name scoping, bounded probe for unknown `reset_ts`, strict quota identity) live-verified epoch 10. Residuals: R-B02 (recovered-primary-`working` probe, Backlog/P1), R-B03 (held-message detection, P2 Backlog). |
| MM-04 | Resolve §4.3 defects + deploy + checksum + observe recovery | **Implemented & verified** for the #111 defect | Integrated `43946ee`/`60d4d6e`; restarted watchdog pid 591068 `source_sha256` match; automatic probe→verify→handback observed. Other §4.3 items roll into R-B01–B04. |
| MM-05 | Continuous development enforced | **Implemented, unverified** | Mandate active; this audit is itself a product of it. `lease check` today: holder Grok, epoch 13 — rotation live. Non-blocking remediation proof is programme-level, not a product test. |
| MM-06 | Product equivalents (work-conserving scheduler etc.) | **Implemented & verified** (scheduling slice) / Implemented, unverified (rest) | `continuous-scheduling` live slice §3.10. Quota-aware execution / leadership transfer still OA-15-packaged. |
| MM-07 | Worker lifecycle automatic | **Implemented, unverified** | Kill→archive performed per REVIEW (e.g. workers `845cb368`, `18a3fcb8`, `11fe48d1` per status records). Automaticity (no memory dependence) is R-D05 Ready (8 sessions to reconcile) — not yet evidenced as automatic. |
| MM-08 | M10-06 reviewed, platform-limited, integrated or blocked | **Defective / blocked (OA-20)** | §3.2. REVIEW `f7f40df3` still held; fix not integrated; Windows advisory-only noted. |
| MM-09 | Exactly three permanent branches | **Missing / aspirational** | Gate B open: 202 local branches / 183 worktrees (programme §3, 2026-12-13). `website` branch creation is R-D06 Ready (depends R-D02). Task branches are the normal mechanism — the *cleanup* is what is owed. |
| MM-10 | Independent audit (this report) | **This deliverable** | Per-capability table §3, gaps §5, Ready items §6. |
| MM-11 | Consolidated plan + register | **Implemented & verified** (doc) | `MASTER-PROGRAMME.md` persisted at `f9afcdf`; lifecycle `Backlog→…→Done` + Blocked defined. Register currency is architect-maintained at handover. |
| MM-12 | Supplied brand as single design system | **Missing / aspirational** (brand files landed) | `74196d4` added guide/design/logo. No tokens applied. R-G01 P0 Ready (OpenSpec propose). |
| MM-13 | UX research + personas/journeys | **Missing / aspirational** | R-F01 P1 Ready (delegate). No pack in evidence tree at `f9afcdf`. |
| MM-14 | Web UI Control Center redesign | **Missing / aspirational** | Depends on G (R-G01). Current UI is M9–M12 generation (§3.5). |
| MM-15 | TUI Mission Control | **Missing / aspirational** | Depends on G. Current TUI is M9-06 generation (§3.6). |
| MM-16 | Website redesign on brand | **Implemented, unverified** (M16 generation) / brand redo **Missing** | §3.7. M14 pine/ochre site integrated; supplied-brand redo + publication outstanding (R-D02 Review, R-G01). |
| MM-17 | Real user-local install (`~/.local`) | **Missing / aspirational** | R-K01 P0 Ready; concurrent task `96324a9d` in progress at audit time. Only `/tmp` isolated installs exist (Gate E open). This audit did not inspect that worker's prefix. |
| MM-18 | Human-style E2E on installed product | **Implemented, unverified** (prep) / programme **Missing** | `app-e2e` pack is the closest human-style run (24 screenshots, PTY, Playwright) — but on `/tmp` SEA, not the `~/.local` install, and it *found* D1/D2/D4. R-L01 stays Backlog behind R-K01. |
| MM-19 | Baseline security review; BLA decision | BLA **Rejected (verified)**; baseline review **Missing** | `bla-assessment-2026-12-13/REPORT.md` (Reject: anti-inspector/WebDriver detectors by default; self-seal fails under `--inspect`; no SEA support; transparency conflict). R-M01 P1 Ready, not run. Sandbox defect §3.2 is the live security gap, not BLA. |
| MM-20 | Docs/release runbooks + owner-only list current | **Implemented, unverified** | Runbooks + OA register current per reads; installed-product doc verification (ROADMAP row 10) still owed — docs must be refreshed *from the installed product* (R-K01) before claiming. |

---

## 5. Gaps ranked

| Rank | Gap | Severity / basis | Blocks |
|---|---|---|---|
| **G1** | **`worker-sandbox` host-exec-path hole live in integrated build (M10-06, #92/PR #97, OA-20)** | **Critical — security.** Re-verified today (§3.2): no `protectedPaths`, `dd376b4` not ancestor. Same class as fixed TE bug; OpenCode-cache variant open. Windows L0 advisory-only even after M10-06 lands. | ROADMAP rows 2/4/5; MM-08; any "sandbox protects host paths" claim. |
| **G2** | **Packaged `about --licences` broken (D2)** — notices file not embedded in SEA; web 501 + CLI exit 1 | **High — transparency/licence gate certifies a distribution that cannot show its licences.** Root cause source-verified in `app-e2e` pack. Undefined whether later SEA packs closed it — must confirm on current tree. | `third-party-transparency`; ROADMAP row 8; MM-19/20 release readiness. |
| **G3** | **No release accepted; three owner gates hold finished code (OA-11 #29, OA-15, OA-17); `git tag` empty** | **High — process.** Code integrated; scenarios/tags/publish outstanding. Prep packs exist (AUDIT-03/06/08) — prep is not acceptance. | Releases 0.1/0.2/0.3; MM-17/18 acceptance reading. |
| **G4** | **Tasks first-run crash (D1, raw HTTP 400, no project selected)** | **Medium — first-run UX defect.** Empty-state copy exists but unreachable. Draft in `app-e2e` pack; not in this tree's `openspec/changes/` (only `archive/`) — fix not yet applied. | ROADMAP row 1/7 first-run; MM-14 baseline. |
| **G5** | **Non-TTY `tui` never exits (D4)** | **Medium — scripting/CI one-shot broken.** Help promises degradation; actual streams forever. Draft in `app-e2e` pack, not archived. | MM-15 baseline; automation use of TUI. |
| **G6** | **Brand system not applied (MM-12); web/TUI/website still pre-brand generations** | **Medium — programme P0.** Supplied brand landed (`74196d4`) but R-G01 not yet proposed. Any redesign before R-G01 forks tokens three ways. | MM-14/15/16; REVIEW R-D02 (`5dced3dc`). |
| **G7** | **No user-local install (MM-17); all packaged evidence is `/tmp` isolated** | **Medium — acceptance environment.** SEA slice verified (§3.8) but spec'd install path (`~/.local`, PATH, upgrade/rollback for owner) unproven. R-K01 in flight (`96324a9d`). | MM-18 E2E; Gate E. |
| **G8** | **Repository hygiene: 202 branches / 183 worktrees; 3-branch policy not landed (MM-09)** | **Low-medium — operability.** Cleanup is R-D06 Ready (depends R-D02). Risk is accidental deletion, not product behaviour. | Gate B. |
| **G9** | **Scanner engine (SkillSpector), Lightpanda, remote transport, code signing, keychain real-OS cells — OA-9 bundle** | **Low-medium — deferred decisions.** Each correctly parked; claims must stay scoped (engine UNVERIFIED, transport UNVERIFIED, signing owner-paid). | `skill-intake`, `remote-access`, `browser-manager` (Lightpanda half), ROADMAP row 8 signing sub-part. |
| **G10** | **Watchdog residuals R-B02 (recovered-primary-`working` never probed) + R-B03 (held-message undetected)** | **Low — dev-tooling edges.** #111 closed the deadlock; these are the next two programme items, correctly Backlog. | MM-02/ME-03 completeness. |
| **G11** | **Thin single-file suites** (leadership, ranking, specialists, roles, catalogue, egmreview, task-templates, transparency) | **Low — regression risk.** Adequate today; where regressions will hide first. Prior matrix cross-cutting note 2, unchanged. | — |
| **G12** | **Historical count prose** ("32 living specs" M0 lines; dated test totals in STATUS) | **Low — readability.** Annotated as historical by AUDIT-07 (`abd34ce`); current total is 46. No action beyond quoting with dates. | ROADMAP row 10 (partial). |

**Honesty notes (things the programme/status already state correctly — audit confirms, does not upgrade):** protected merge is intentionally fenced with no human-bound approval auth (ADR-028) — refusal path tested, merge must never be claimed; conversation-resume Cursor→Grok unsupported (recorded limit); handback deferral while Codex quota-down was deliberate; typecheck scar on wave runs `49022241702`/`49022637756` was the non-blocking job, watchdog job itself green — fixed by `3313248` per status record, not re-run here.

---

## 6. Recommended next Ready items (mapped to MASTER ids)

Only items already in the register (`MASTER-PROGRAMME.md` §4) or directly implied by a gap above. No new requirements invented.

| Pri | Register id | Action (audit recommendation) | Closes / feeds |
|---|---|---|---|
| P0 | **R-D01** (REVIEW M10-06 `f7f40df3`) | Release via holder when primary can run (OA-20); architect reviews branch diff **incl. committing the uncommitted Seatbelt test in-worktree first**; claim must stay platform-limited (Linux bwrap + macOS Seatbelt; Windows advisory-only — separate Windows change owed). | G1; MM-08; #92/#97; ROADMAP rows 2/5. Independent work otherwise continues — do not pause the programme for this. |
| P0 | **R-G01** (brand design system OpenSpec) | Propose tokens for web/website/TUI + honest SVG logo derivatives in one change; archive before MM-14/15/16 implementation spawns. | G6; MM-12; unblocks H/I/J. |
| P0 | **R-K01** (`96324a9d` in progress) | Complete `~/.local` install record; architect verifies against live prefix (commands/URLs/upgrade/rollback). | G7; MM-17; Gate E; feeds R-L01. |
| P0 | **R-B01** follow-through | R-B01's #111 fix is integrated+live (§3.9); decide R-B02 inside its design record and close R-B01 only after checksum/recovery observation already recorded — do not re-open #111. | MM-03/04; G10 (partially). |
| P1 | **R-A01** REVIEW (`fe589755`) | Architect verifies citations in this report (paths, grep/ancestor checks, run IDs); correct or accept. Evidence-only; no product merge required unless the report path needs commit. | MM-10. |
| P1 | **R-D02** (REVIEW M17 `5dced3dc`) then **R-D06** (branch inventory) | Review website vibe against supplied brand (R-G01 outcome may supersede); then inventory + safe cleanup to 3 branches, create `website` from `website/premium-redesign`. | G8; MM-09; Gate B. |
| P1 | **R-D03** (`5f013392`), **R-D05** (8 sessions) | Review Skill CLI consent result; kill→archive reconciled sessions after their reviews. | MM-07; Gate B. |
| P1 | **R-F01** (UX research) | Delegate personas/journeys pack; light-touch is enough to feed R-G01. | MM-13; feeds G. |
| P1 | **R-M01** (baseline security review) | Run after R-K01 install exists (review the *installed* product). BLA already Rejected — do not re-litigate. | MM-19; Gate G. |
| P1 | **R-L01** (human-style E2E, Backlog) | After R-K01: installed-product Playwright/PTY/fault-scenario run; fold D1/D2/D4 closures into its defect list. | MM-18; Gate F. |
| P2 | **R-D04** (`b03d4d16`) | Rejection-notice typo review + integrate. | MM-07 hygiene. |
| — | Owner actions (no task) | OA-20 release `f7f40df3` when holder can run; OA-11/OA-15/OA-17 scenario runs + tagging; website publication; OA-19 Mermaid decision; OA-9 bundle items; OA-21 optional. | G1/G3/G9. |

**D1/D2/D4 disposition (auditor note, not a register item):** the three `app-e2e` drafts are defects in the *packaged* distribution found by the closest human-style run yet. They need OpenSpec changes (or fold into R-L01's defect list) before any release-acceptance claim — source fixes alone, without re-running the packaged check, would repeat F3-pattern drift. D2 additionally needs a current-tree confirmation run because later SEA packs (`sea-notices-retest-2026-12-13/`, `ubuntu-sea-reinstall-2026-12-13/`) post-date the `app-e2e` baseline (`9603c6e`) and may have closed it; this audit did not re-run the packaged licences check.

---

## 7. Method, limits & reproducibility

**Method:** Graphify first per AGENTS.md (`graphify query "capability matrix"` → 90 nodes, BFS; further reads only where the graph/status already located the file). Read `MASTER-PROGRAMME.md`, `ROADMAP.md`, `PROJECT-STATUS.md`, `OWNER-ACTIONS.md`, the prior capability matrix trio (`MATRIX.md`/`FINDINGS.md` in `product-capability-audit-2026-12-12/` — baseline + 2026-12-13 refresh + footnote refresh), and the evidence packs cited inline (`app-e2e-2026-12-13`, `sea-upgrade-rollback-2026-12-13`, `browser-interact-2026-12-13`, `continuous-sched-evidence-2026-12-13`, `release-gate-refresh-2026-12-13`, `bla-assessment-2026-12-13`, `watchdog-handback-recovery-2026-12-13`). Every reclassification was spot-verified on disk (living-spec count, `protectedPaths` grep, ancestor check, `git tag`, `gh` open lists, `openspec validate --all --strict`). No product code, spec, ADR, status or MASTER file was edited; no commit/push; no `graphify update` (workers never rewrite the graph).

**Reproduce the re-verifications:**

```bash
git log --oneline -1                                    # f9afcdf …
openspec validate --all --strict                        # 46 passed, 0 failed
grep -r protectedPaths packages/devweft/src/sandbox packages/devweft/src/execution   # no hits
git merge-base --is-ancestor dd376b4 HEAD; echo $?      # 1 (not ancestor)
git tag | wc -l                                         # 0
gh issue list --state open; gh pr list --state open     # #112/#92/#29; #97 DRAFT
ls openspec/specs/ | wc -l; ls openspec/changes/        # 46; archive/ only
python3 scripts/ops/devweft_watchdog.py lease check     # exit 3, holder grok epoch 13 (worker is not architect — expected)
```

**Limits:** single baseline (`f9afcdf`), Linux host only (macOS/Windows assessed from CI records and code, not local runs); no `npm ci` and no test re-runs (counts cited from pack REPORTs and labelled as records); CI read via recorded run IDs, not re-executed; R-K01's concurrent install work not inspected; D2's current-tree state not re-run (see §6 note). If the architect re-runs the packaged licences check and it passes, §3.8's D2 defect downgrades to Implemented, unverified — the rest of §5 is unaffected.

**Files:** this report only (`docs/research/evidence/architecture-product-audit-2026-12-13/REPORT.md`). No supporting matrices were needed beyond the inline tables; the prior matrix remains the detailed per-spec ledger and is cited, not duplicated.
