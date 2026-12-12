# DevWeft

**Many agents. One mission.**

DevWeft is a local-first development platform that runs multiple AI agents together under a single controller. It manages tasks, enforces a safety model, and provides a web and terminal UI for students and independent developers.

Status: release 0.1 candidate, source runnable with Node.js 24, owner acceptance (#29) pending, no published binary yet. Owner-only acceptance still outstanding: scenarios 8–10 for 0.1 (#29/OA-11), 1–4 for 0.2 (#39/OA-15), 6–7 for 0.3 (#49/OA-17) — see [release readiness](docs/research/evidence/docs-release-reconcile-2026-12-14/RELEASE-READINESS.md) for what is verified locally vs. owner-only remaining. Note: the packaged single binary currently serves the API only — `GET /` returns the honest `not-found` envelope because web assets are not yet embedded (in-flight change `sea-embed-web-ui-assets`); use the source build above for the web UI today.

## What it does today

- **Controller and loopback API** — a single writer (`devweft serve`) owns the store; all CLI commands go through the loopback client.
- **Task lifecycle with leases and bounded retries** — tasks move through `draft → ready → leased → running → awaiting-review`; at most three attempts by default, then `failed` with an escalation; a controller restart reconciles leases instead of re-running finished work.
- **Per-task Git clones** — each task gets a shared checkout on its own branch; commits never touch the protected branch.
- **Sandbox levels L0/L1/L2** — Linux bubblewrap, macOS Seatbelt, Windows L0 "reduced isolation" (no L1/L2 on Windows).
- **Free-only eligibility with reviewed overlay** — `free-only` spend policy by default; unknown prices count as paid; your own reviewed overlay file supplies the price and access evidence a model needs before it can run.
- **Web UI** — views for tasks, logs, approvals, skills, plugins and about, served same-origin behind admission with strict CSP.
- **Terminal UI** — bounded live view (`devweft tui`) that degrades to plain lines outside a TTY.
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
dw project add demo /tmp/dw-repo
dw task plan --project demo --id t1 --objective "Add a greeting" --acceptance "README greets"
dw logs --events -f                # follow live events
```

The task stays `ready` until a runner is eligible: add one to `allowedRunners` with a reviewed overlay entry (runbook below).

**First 10 minutes:** [docs/operations/FIRST-10-MINUTES.md](docs/operations/FIRST-10-MINUTES.md) walks a fresh clone from a scratch `DEVWEFT_HOME` through `dw serve`, the setup/discovery wizard and one safe fake-runner task — no paid model call needed.

![Setup wizard, Detect step (desktop, dark)](docs/research/evidence/first-10-minutes-2026-12-11/setup-detect-1440-dark.png)

![Dashboard (desktop, dark)](docs/research/evidence/first-10-minutes-2026-12-11/dashboard-1440-dark.png)

Screenshots captured 2026-12-11 against a scratch home (project `demo`); see [manifest](docs/research/evidence/first-10-minutes-2026-12-11/manifest.txt).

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
- macOS L1 and L2 are proven on GitHub's macOS runners, not yet on a real Mac with a real agent.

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