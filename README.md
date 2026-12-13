# DevWeft

**Many agents. One mission.**

DevWeft is a local-first development platform that runs multiple AI agents together under a single controller. It manages tasks, enforces a safety model, and provides a web and terminal UI for students and independent developers.

Status: release 0.1 candidate, source runnable with Node.js 24, Linux verified on real hardware (macOS CI-only, Windows L0 only), owner acceptance (#29) pending, no published binary yet. Owner-only acceptance still outstanding: scenarios 8–10 for 0.1 (#29/OA-11), 1–4 for 0.2 (#39/OA-15), 6–7 for 0.3 (#49/OA-17) — see [release readiness](docs/research/evidence/docs-release-reconcile-2026-12-14/RELEASE-READINESS.md) for what is verified locally vs. owner-only remaining. The packaged SEA binary (`npm run sea` on Node 26) embeds the web UI — packaged `GET /` serves the SPA from the binary alone after bootstrap (`sea-embed-web-ui-assets`).

## What it does today

- **Controller and loopback API** — a single writer (`devweft serve`) owns the store; all CLI commands go through the loopback client.
- **Task lifecycle with leases and bounded retries** — tasks move through `draft → ready → leased → running → awaiting-review`; at most three attempts by default, then `failed` with an escalation; a controller restart reconciles leases instead of re-running finished work.
- **Per-task Git clones** — each task gets a shared checkout on its own branch; commits never touch the protected branch.
- **Sandbox levels L0/L1/L2** — verified on real Linux hardware with bubblewrap; macOS Seatbelt is CI-only evidence so far; Windows runs L0 "reduced isolation" only (no L1/L2 on Windows).
- **Free-only eligibility with reviewed overlay** — `free-only` spend policy by default; unknown prices count as paid; your own reviewed overlay file supplies the price and access evidence a model needs before it can run.
- **Web UI (Control Center)** — the first page is **Overview**, with four real-count tiles (Verified, Running workers, Ready for review, Blocked) that drill into Tasks; the sidebar is grouped as Work, Agents & providers, Knowledge, Activity and Settings, with About pinned last; phones get a bottom bar. Tasks, logs, approvals, skills, plugins and about sit behind the same loopback admission with strict CSP.
- **Terminal UI (Mission Control)** — `devweft tui` shows wide (≥120 cols), standard (80–119) and narrow (<80) layouts, with an `f` focus mode, an Archived board group and ASCII status below 80 cols; outside a TTY it degrades to bounded plain lines. Press `?` in the TUI for the full key list.
- **MCP tools for agents** — a per-attempt MCP server (`task_complete`, `checkpoint`, `knowledge.search`, `browser.check`), fenced by the attempt's lease.
- **OpenSpec-driven development** — all changes proposed, specified and validated through OpenSpec before implementation.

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
dw task plan --project demo --id t1 --objective "Add a greeting" --acceptance "README greets"
dw logs --events -f                # follow live events
```

The task stays `ready` until a runner is eligible: add one to `allowedRunners` with a reviewed overlay entry (runbook below).

**First 10 minutes:** [docs/operations/FIRST-10-MINUTES.md](docs/operations/FIRST-10-MINUTES.md) walks a fresh clone from a scratch `DEVWEFT_HOME` through `dw serve`, the setup/discovery wizard and one safe fake-runner task — no paid model call needed. Open the web UI with the one-time link from `dw ui`; a reused link shows an expired page, so run `dw ui` again for a fresh one.

![Setup Detect step: detected agent cards with paths, sign-in state and model counts, under the five-step wizard strip](packages/website/public/product/setup-detect-1440-dark.png)

![Overview: four real-count tiles (Verified tasks, Running workers, Ready for review, Blocked tasks), Live agents, provider health and recent escalations, with the grouped sidebar](packages/website/public/product/dashboard-1440-dark.png)

![Tasks table: six ready tasks with ids, titles, state, model, role, attempt and updated columns](packages/website/public/product/tasks-1440-dark.png)

![Command palette open over Tasks, listing every section (Overview highlighted) to jump to](packages/website/public/product/command-palette-1440-dark.png)

Screenshots are the refreshed desktop-dark product images under `packages/website/public/product/` (1440×900), captured against a scratch home; the tile counts shown are that capture's real counts at the time.

Full walkthrough: [docs/operations/MANUAL-TEST-GUIDE.md](docs/operations/MANUAL-TEST-GUIDE.md).  
Eligibility setup for real agents: [docs/operations/RELEASE-0.1-RUNBOOK.md](docs/operations/RELEASE-0.1-RUNBOOK.md).

## Safety model in brief

- **Protected branches never merge without you** — `approve-merge` refuses (exit 3), ADR-028.
- **Free-only by default** — unknown prices count as paid; ADR-021.
- **No telemetry** — no usage statistics, crash reports or identifiers leave your machine; ADR-035.
- **Catalogue refresh is opt-in** — no catalogue is bundled and nothing is fetched until you enable `catalogueRefresh` and run `devweft catalogue refresh`.

## Known limits in 0.1

- Protected-branch merges are yours to do in Git; `approve-merge` always refuses (exit 3).
- Windows runs at L0 only ("reduced isolation"); L1 and L2 are Linux and macOS.
- L1 allows network egress (no allowlist yet, ADR-022).
- The catalogue is empty until you opt in to `catalogue refresh`; eligibility then relies on your reviewed overlay.
- Linux is the only platform verified on real hardware so far. macOS L1 and L2 are proven on GitHub's macOS runners (CI-only evidence), not yet on a real Mac with a real agent.

## Architecture and documentation map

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
- [Website publishing (free static hosts)](packages/website/docs/DEPLOY.md) — owner-operated; the marketing site (`npm run website:build` → `packages/website/dist/`) is not embedded in the SEA binary

## Development

Gates (all must pass):

```bash
npm run check
npx tsc --noEmit -p .
npm run lint
npm run web:test
openspec validate --all --strict
```

OpenSpec workflow: see [AGENTS.md](AGENTS.md).

Contributing: see [CONTRIBUTING.md](CONTRIBUTING.md).

Licence: Apache-2.0 — see [LICENSE](LICENSE).