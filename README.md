# DevWeft

<p align="center">
  <img src="docs/assets/readme/logo.webp" alt="DevWeft logo: a woven D of blue, teal and violet strands over the wordmark" width="220">
</p>

**Many agents. One mission.**

A local-first development platform that runs multiple AI agents together
under a single controller. It manages tasks, enforces a safety model, and
provides a web and terminal UI for students and independent developers —
so you can turn a real problem into working, tested software with the
tools and free-model routes you already have.

Our direction: help learners, creators and engineers move from a real-world
problem to working software through guided discovery, design, development
and delivery. Learning missions are available in the source build (see
[Learn / Build / Engineer](#learn--build--engineer)); the guided Build
workflow and hosted learning pilot are still planned.

> **Status:** release 0.1 candidate, source runnable with Node.js 24,
> Linux verified on real hardware (macOS CI-only, Windows L0 only), owner
> acceptance ([#29](https://github.com/saddam0509/DevWeft/issues/29)) pending,
> no published binary yet. Owner-only acceptance still outstanding: scenarios
> 8–10 for 0.1 (#29/OA-11), 1–4 for 0.2 (#39/OA-15), 6–7 for 0.3 (#49/OA-17)
> — see [release readiness](docs/research/evidence/docs-release-reconcile-2026-12-14/RELEASE-READINESS.md)
> for what is verified locally vs. owner-only remaining. The packaged SEA
> binary (`npm run sea` on Node 26) embeds the web UI — packaged `GET /`
> serves the SPA from the binary alone after bootstrap
> (`sea-embed-web-ui-assets`).

[What it does today](#what-it-does-today) ·
[Learn / Build / Engineer](#learn--build--engineer) ·
[Learning experience](#learning-experience) ·
[Features & integrations](#features-and-integrations) ·
[Quick start](#quick-start) ·
[Architecture](#architecture) ·
[Safety & privacy](#safety-and-privacy) ·
[Roadmap](#roadmap) ·
[Contributing](#contributing)

## What it does today

- **Controller and loopback API** — a single writer (`devweft serve`) owns the store; all CLI commands go through the loopback client.
- **Task lifecycle with leases and bounded retries** — tasks move through `draft → ready → leased → running → awaiting-review`; at most three attempts by default, then `failed` with an escalation; a controller restart reconciles leases instead of re-running finished work.
- **Per-task Git clones** — each task gets a shared checkout on its own branch; commits never touch the protected branch.
- **Sandbox levels L0/L1/L2** — verified on real Linux hardware with bubblewrap; macOS Seatbelt is CI-only evidence so far; Windows runs L0 "reduced isolation" only (no L1/L2 on Windows).
- **Free-only eligibility with reviewed overlay** — `free-only` spend policy by default; unknown prices count as paid; your own reviewed overlay file supplies the price and access evidence a model needs before it can run.
- **Web UI (Control Center)** — the first page is **Overview**, with four real-count tiles (Verified, Running workers, Ready for review, Blocked) that drill into Tasks; the sidebar lists Overview, Projects, Tasks & reviews, Agents, Providers, Knowledge, Activity and Settings; phones get a bottom bar. Tasks, logs, approvals, skills, plugins and about sit behind the same loopback admission with strict CSP.
- **Terminal UI (Mission Control)** — `devweft tui` shows wide (≥120 cols), standard (80–119) and narrow (<80) layouts, with an `f` focus mode, an Archived board group and ASCII status below 80 cols; outside a TTY it degrades to bounded plain lines. Press `?` in the TUI for the full key list.
- **MCP tools for agents** — a per-attempt MCP server (`task_complete`, `checkpoint`, `knowledge.search`, `browser.check`), fenced by the attempt's lease.
- **Parallel workers with a file-scope guard** — the controller runs as many workers as the device allows (RAM, CPU, load; GPU only for local models), never two on the same declared files, records a worker's real question as `worker-needs-input`, and keeps the architect as planner and reviewer while the controller stays the only launcher and stopper.
- **Architect tiers and failover** — a shipped architecture puts Claude in the architect role, Codex as its backup and the free OpenCode route on the work; a task's weight picks the light, standard or deep model in that family, architecture and review work launch on the active architect, and a limit-paused architect hands over to the backup and comes back when its reset passes. `devweft architect status`, the TUI palette and a Web settings panel show the plan.
- **Provider stop recognition** — the published limit lines of Claude, Codex, Cursor, Grok and Antigravity are read as provider stops, including the ones that look like a question or an upgrade offer; the matching account is paused until the reset instead of the run waiting for a person.
- **Store recovery and portability** — automatic pre-migration snapshots, `backup snapshots|prune|rehearse|recover`, `store check|compact|export|import` in an open JSON Lines format (a conflicting import row is refused unless you allow replacement), one controller per home, and a damaged store restored from a verified snapshot at start-up.
- **OpenSpec-driven development** — all changes proposed, specified and validated through OpenSpec before implementation.

### Screenshots

Real captures from a scratch `DEVWEFT_HOME` with synthetic data (project
`demo`, tasks `t1`–`t3`), taken against the source build on a loopback
port. No model call was made for these images.

![Control Center Overview: tiles for Verified, Running and Review counts, a dependency-flow strip (Plan, Implement, Review), the three demo tasks in Ready state, and a Needs-attention panel](docs/assets/readme/control-center-overview-1440-dark.png)

![Control Center Tasks: the three demo tasks (t1, t2, t3) listed as Ready with attempt 0, under Tasks & reviews tabs with an Approvals tab beside them](docs/assets/readme/control-center-tasks-1440-dark.png)

![Control Center Approvals (the review view): explains that protected-branch merges are owner actions with git (ADR-028) and that nothing is awaiting review](docs/assets/readme/control-center-review-1440-dark.png)

Mission Control (the terminal UI, `devweft tui`) at wide and narrow widths.
The TUI shots are faithful renders of the real PTY screen text captured
with the evidence harness (`docs/research/evidence/tui-mission-control-2026-12-13/`),
so the layout, counters and event lines are the product's own output.

![Mission Control wide layout (140 columns): project tree, architect-session overview with scheduler events, next-action panel, providers and resource bars, and the eight-view list from Overview to Settings](docs/assets/readme/mission-control-wide-140.png)

![Mission Control narrow layout (70 columns): single-pane overview with abbreviated view tabs (Ovw, Tsk, Agt, Prv, Rev, Act, Set, Cfg) and the compact key footer](docs/assets/readme/mission-control-narrow-70.png)

## Learn / Build / Engineer

Three experience presets over one project identity — switch any time
without data loss. The **Engineer** path and the **Learn** mission layer
exist today in the source build; the guided **Build** workflow is planned.

### Engineer — available today

The professional workflow above: plan tasks with acceptance criteria,
delegate to eligible runners under leases and sandbox levels, review
diffs, and merge locally. Protected-branch merges stay yours (ADR-028).
Nothing about this path requires a mission or a lesson.

### Build — planned

Bring your own problem: an adaptive plan from your description, context,
skill level, goals, hardware, available providers and budget, then the
same task engine, review gates and test evidence. The plan is a proposal
you revise and approve — it never implies consent to external access,
accounts or deployment. Not implemented yet.

### Learn — available in the source build

Story-led missions with checkpoints, hint levels and evidence-based
progress. The flagship mission, `apartment-maintenance-001` (*A Better
Place to Live*), ships as a local mission pack that materialises under
`<data>/missions/` on the first `devweft serve`; the learning layer has
Web UI and TUI views and CLI commands (`devweft learn status|structure|
aids|explain …`). Learning is embedded in the real workflow — research,
specification, implementation, testing, local run — not a separate
tutorial app.

Limits: learning state is local-first (no upload); provider-backed
mentor explanations run only when you configure an eligible model, and
skip honestly with a reason when none exists. The hosted pilot and PWA
client are not built, and the mission story text still awaits owner
approval. Evidence and scope: `PROJECT-STATUS.md` and
[expansion plan](docs/planning/LEARNING-EXPANSION-PLAN.md).

## Learning experience

<details>
<summary>The apartment mission journey</summary>

The flagship mission teaches the full workflow on a
fictional-but-realistic problem: residents report faults in a chat
group, the manager chases technicians, and the committee wants
accountability and a monthly expense record. You discover the problem,
research alternatives, define an MVP, write an OpenSpec change, design,
implement with agents, test, run locally, and operate it — including a
simulated missed visit and a restore drill.

```
Discovery → Research → OpenSpec → Design → Implementation → Tests → Run locally → Operate → Portfolio
```

The mission pack, learning primitives, progress, mentor/assistant levels,
assessment portfolio and debug/playground/career surfaces are integrated
in the source build; the [owner brief](docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md)
and [expansion plan](docs/planning/LEARNING-EXPANSION-PLAN.md) hold the
full intended journey. Items that need owner approval or extra tooling
(story text, interactive TUI recording, hosted pilot) stay open and are
not claimed as complete.

</details>

## Features and integrations

| Capability | Status | Platforms / limits | Evidence |
|---|---|---|---|
| Controller, loopback API, task lifecycle with leases & bounded retries | Supported | Linux verified on real hardware | [Release readiness](docs/research/evidence/docs-release-reconcile-2026-12-14/RELEASE-READINESS.md) |
| Per-task Git clones, protected-branch fence | Supported | All supported platforms | ADR-028, [Manual test guide](docs/operations/MANUAL-TEST-GUIDE.md) |
| Sandbox L1/L2 (bubblewrap / Seatbelt) | Supported (Linux), CI-only (macOS) | Linux real hardware; macOS runners only; Windows: none (L0 only) | ADR-022, [Known limits](#known-limits) |
| Sandbox L0 "reduced isolation" | Supported | All platforms; weakest isolation | ADR-022 |
| Free-only eligibility (`free-only` policy, unknown price = paid) + reviewed overlay | Supported | Your own overlay supplies price/access evidence | ADR-021, [Release 0.1 runbook](docs/operations/RELEASE-0.1-RUNBOOK.md) |
| Catalogue refresh (opt-in, nothing bundled) | Optional | Off by default until you enable `catalogueRefresh` | ADR-021 |
| Web UI (Control Center) & Terminal UI (Mission Control) | Supported | Source build; phones get a bottom bar; TUI degrades outside a TTY | Screenshots above |
| Per-attempt MCP tools (`task_complete`, `checkpoint`, `knowledge.search`, `browser.check`) | Supported | Fenced by the attempt's lease | ADR-018 |
| OpenCode / existing free routing (owner-configured) | Supported via your configuration | DevWeft does not reconfigure your routes | ADR-038 |
| Packaged SEA binary with embedded web UI | Supported, unsigned | `npm run sea` on Node 26; `v*` tags build unsigned binary + tarball + `SHA256SUMS` via the Release workflow (no published binary or npm package yet) | [SEA packaging](docs/operations/SEA-PACKAGING.md) |
| Backup, verify, restore and event retention | Supported | Local CLI; `backup restore` needs the controller stopped; covers the store, not evidence files or keys | [Backup and restore](docs/operations/BACKUP-RESTORE.md) |
| Store recovery and portability | Supported | Automatic snapshot before every upgrade, plus `backup snapshots\|prune\|rehearse\|recover`, `store check\|compact\|export\|import`; one controller per home; read-only recovery view in Web and TUI; restore needs the controller stopped | [Backup and restore](docs/operations/BACKUP-RESTORE.md) |
| Learning missions, mentor hints, BYOP planning | Available (source build) / planned (Build, hosted pilot) | Local-first; no upload; provider-backed explanations need your eligible model; story text awaits owner approval | [Learning experience](#learning-experience), `PROJECT-STATUS.md` |
| Optional design companions (e.g. OpenDesign) | Available (source build) | Catalogue, manual import, MCP specialist gate and TUI palette; no automatic install adapter | [Expansion plan](docs/planning/LEARNING-EXPANSION-PLAN.md) |

Claims we do **not** make: no "unlimited AI", no "free forever", no
"one click to production", no "works on every OS". Free-only means
DevWeft will not dispatch unknown-price or paid models without your
reviewed overlay evidence; quotas, plan terms and provider availability
remain yours to verify.

## Quick start

Prerequisites: Node.js 24, Git, bubblewrap on Linux for L1.

```bash
# In the DevWeft repository
npm ci --ignore-scripts
npm run web:build
alias dw="node $PWD/packages/devweft/src/main.ts"
export DEVWEFT_HOME=$(mktemp -d)   # scratch data, config and logs
mkdir -p /tmp/dw-repo && cd /tmp/dw-repo && git init -b main && echo hello > README.md && git add . && git commit -m init && cd -
dw doctor                          # shows paths, sandbox levels, overlay status
dw serve                           # leave running in its own terminal
# In another terminal with the same DEVWEFT_HOME and alias:
dw status
dw provider list                   # exits 1 by design while the catalogue is missing; enable the opt-in refresh to fill it
dw project add demo /tmp/dw-repo
dw task plan --project demo --id t1 --change demo --objective "Add a greeting" --acceptance "README greets"
dw logs --events -f                # follow live events
```

Start from nothing instead: `dw project add demo /tmp/new-app --create` makes the folder, runs `git init` and an empty first commit, then registers it (the Web UI has the same "Start a new project here" box in Register project). Save your own task template with `dw templates add my-job --title … --description … --objective … --acceptance …`, then `dw task plan --project demo --id t2 --template my-job --change demo`. Register a provider or a custom agent CLI with `dw providers add <id> …` and `dw agents add <id> -- /abs/path/to/cli`. Stand-in proof of two parallel workers, the provider-limit pause and web/terminal parity: [docs/research/evidence/full-journey-2026-12-21/REPORT.md](docs/research/evidence/full-journey-2026-12-21/REPORT.md).

The task stays `ready` until a runner is eligible: add one to `allowedRunners` with a reviewed overlay entry (runbook below).

**First 10 minutes:** [docs/operations/FIRST-10-MINUTES.md](docs/operations/FIRST-10-MINUTES.md) walks a fresh clone from a scratch `DEVWEFT_HOME` through `dw serve`, the setup/discovery wizard and one safe fake-runner task — no paid model call needed. Open the web UI with the one-time link from `dw ui`; a reused link shows an expired page, so run `dw ui` again for a fresh one.

![Setup Detect step: detected agent cards with paths, sign-in state and model counts, under the five-step wizard strip](site/src/assets/setup-detect.png)

Full walkthrough: [docs/operations/MANUAL-TEST-GUIDE.md](docs/operations/MANUAL-TEST-GUIDE.md).
Eligibility setup for real agents: [docs/operations/RELEASE-0.1-RUNBOOK.md](docs/operations/RELEASE-0.1-RUNBOOK.md).

## Architecture

```mermaid
flowchart TB
  UI["Control Center (web UI) / Mission Control (TUI) / CLI"] --> API["Loopback API + admission (single writer)"]
  API --> CTRL["Controller: tasks, leases, retries, review"]
  CTRL --> STORE[("SQLite store")]
  CTRL --> WORK["Per-attempt sandbox (L0/L1/L2) + per-task Git clone"]
  CTRL --> ELIG["Free-only eligibility + reviewed overlay"]
  CTRL --> MCP["Per-attempt MCP tools"]
```

Text fallback (same diagram in words): the web UI, TUI and CLI all talk to
one loopback API with strict admission; a single-writer controller owns
the SQLite store and the task lifecycle (leases, bounded retries, restart
reconciliation); each attempt runs in its own sandbox level with a
per-task Git clone; model dispatch is gated by the free-only eligibility
check and your reviewed overlay; and agents get lease-fenced MCP tools.
Detail: [Technical architecture](docs/architecture/TECHNICAL-ARCHITECTURE.md),
[Architecture overview](docs/architecture/ARCHITECTURE.md),
[Execution model](docs/architecture/EXECUTION.md).

## Safety and privacy

- **Protected branches never merge without you** — `approve-merge` refuses (exit 3), ADR-028.
- **Free-only by default** — unknown prices count as paid; ADR-021.
- **No telemetry** — no usage statistics, crash reports or identifiers leave your machine; ADR-035.
- **Catalogue refresh is opt-in** — no catalogue is bundled and nothing is fetched until you enable `catalogueRefresh` and run `devweft catalogue refresh`.

**No-spend policy:** under `free-only`, DevWeft will not dispatch to a
model whose price and access are not evidenced in your reviewed overlay;
unknown prices count as paid and therefore ineligible. There is no paid
fallback and no automatic account or provider switching.

### Known limits

- Protected-branch merges are yours to do in Git; `approve-merge` always refuses (exit 3).
- Windows runs at L0 only ("reduced isolation"); L1 and L2 are Linux and macOS.
- L1 allows network egress (no allowlist yet, ADR-022).
- The catalogue is empty until you opt in to `catalogue refresh`; eligibility then relies on your reviewed overlay.
- Linux is the only platform verified on real hardware so far. macOS L1 and L2 are proven on GitHub's macOS runners (CI-only evidence), not yet on a real Mac with a real agent.
- Memory-pressure scheduling (new workers wait while the machine is swapping hard) reads `/proc/pressure/memory` on Linux, `sysctl` on macOS and a CIM query on Windows. Only the Linux path is checked on real hardware; macOS and Windows are covered by unit tests on recorded output.
- CI runs the full check suite on Ubuntu only; macOS and Windows jobs run the sandbox, vault and ACL subsets. Release artefacts are built and smoke-tested on Linux only.
- Code signing (OA-9) and npm publication are not enabled; tagged releases are unsigned and checksummed.

## Roadmap

No tagged release exists yet: 0.1, 0.2 and 0.3 code is integrated, and
owner acceptance (OA-11/OA-15/OA-17, scenarios above) is the gate to
each tag. The learning expansion (missions, design companions, free
resource catalogue) is specified in the [expansion
plan](docs/planning/LEARNING-EXPANSION-PLAN.md) and lands after the
Web UI/TUI acceptance, without weakening the existing release gates.
Track progress in the [roadmap](ROADMAP.md) and
[release readiness](docs/research/evidence/docs-release-reconcile-2026-12-14/RELEASE-READINESS.md).

- [x] Controller, task lifecycle, sandbox levels, Control Center & Mission Control (source build)
- [ ] Owner acceptance and first tagged release (OA-11/OA-15/OA-17)
- [x] Learning missions, free-resource catalogue and optional design companions (source build)
- [ ] Guided Build path and hosted learning pilot (planned, specified)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) for the
OpenSpec workflow (propose → approve → apply → validate → review →
archive). Gates (all must pass):

```bash
npm run check
npx tsc --noEmit -p .
npm run lint
npm run web:test
openspec validate --all --strict
```

OpenSpec workflow: see [AGENTS.md](AGENTS.md).

## Documentation map

- [Product vision](docs/product/VISION.md)
- [Product requirements](docs/requirements/PRD.md)
- [Technical architecture](docs/architecture/TECHNICAL-ARCHITECTURE.md)
- [Architecture overview](docs/architecture/ARCHITECTURE.md)
- [Execution model](docs/architecture/EXECUTION.md)
- [ADR decision log](docs/decisions/)
- [Living specs](openspec/specs/)
- [Project status](PROJECT-STATUS.md)
- [Session handover](SESSION-HANDOVER.md)
- [Foundation evaluation](docs/research/FOUNDATION-EVALUATION.md)
- [Modular reuse strategy](docs/decisions/ADR-013-MODULAR-REUSE.md)
- [Skills and security](docs/security/SKILLS-AND-SECURITY.md)
- [Technology register](docs/technology-register/REGISTER.md)
- [Research methodology](docs/research/EVALUATION.md)
- [Roadmap](ROADMAP.md)
- [Agent instructions](AGENTS.md)
- [Website (free static hosting)](site/README.md) — owner-operated; the marketing site (`npm run website:build` → `site/dist/`) is not embedded in the SEA binary

Licence: Apache-2.0 — see [LICENSE](LICENSE). Third-party notices:
`THIRD-PARTY-NOTICES.md` (run `dw about --licences` for the shipped list).
