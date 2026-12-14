# Proposal

## Why

The owner cannot judge whether the Web UI and TUI pages actually work with nothing in them (UF-11: "Fill every page with realistic data... so the real look can be judged"). A fresh `DEVWEFT_HOME` renders empty lists, zero KPIs and no worker history, so every page review is speculative. A deterministic, offline seeder that fills a throwaway home through the real public paths — store, controller, knowledge index, providers — makes every page judgeable in under 30 seconds without touching the owner's real data.

## What Changes

- Add `scripts/demo/seed.ts`, run with `node scripts/demo/seed.ts --home <dir>` (optionally `--force`, `--seed`), which creates a separate demo `DEVWEFT_HOME` (platform roots resolved from that home) and refuses a non-empty home unless `--force` is given.
- The seeder writes only through the real public ports — `Platform` roots, `openStore`/`Store` (projects, tasks, leases, attempts, reviews, evidence, events, accounts), `createController` (task creation and legal lifecycle transitions), `createEvidenceStore`, `createKnowledgeIndex` and the `accounts` helpers it composes. It never hand-writes database rows, calls a network, or launches a model.
- Seed content: 3 real local git repositories under the demo home (initial commit on `main`, source files, a README, `docs/`, `openspec/changes/*/tasks.md`), registered via `store.addProject` with target branch `main`; about 40 tasks across draft, ready, leased, running, blocked, retryable (failed with retry), awaiting-review, reviewed, rejected, integrated, approved-merge and cancelled, with attempts (pid-less rows so serve reconciliation leaves them ambiguous, never interrupted), evidence artefacts, review verdicts and real integration merge SHAs produced by merging task branches into `ai/integration` in the demo repos.
- Events spread over about 12 hours (fixed seed and clock, deterministic) so worker-state history and KPIs are populated; knowledge entries arrive via a real `KnowledgeIndex.sync` over the demo repos; provider accounts cover active, quota-limited (finite pause), standby/read-capable and disabled/signed-out states with fake names and no keys.
- Add `scripts/demo/README.md` (how to run `devweft serve` against the demo home) and one deterministic test (`scripts/demo/seed.test.ts`) that seeds a temp home and asserts the per-status task counts, project registration and knowledge indexing.

Out of scope: any production command surface (`devweft demo` is not added), changes to serve/controller/store behaviour, new dependencies, real provider calls or credentials, and touching the owner's real home or `~/.local/opt/devweft-review` data.

## Capabilities

### New Capabilities

- `demo-workspace`: the deterministic, offline demo-home seeder — its refusal rules, content shape, public-path writes and reproducibility guarantees.

### Modified Capabilities

None. No living spec's requirements change; the seeder composes existing ports (`platform`, `store`, `task-lifecycle`, `knowledge-index`, `provider-accounts`, `test-evidence`) without altering them.

## Impact

- New files only: `scripts/demo/seed.ts`, `scripts/demo/seed.test.ts`, `scripts/demo/README.md`, and this change under `openspec/changes/demo-workspace-seed/`. No existing file is edited.
- Node built-ins only (fs, path, child_process for git, crypto via the evidence port); no network, no packages, no model calls. Deterministic: fixed default seed and clock; the same `--seed` reproduces identical counts and event timestamps.
- The demo home is a disposable scratch directory; seeding refuses non-empty homes without `--force` so an accidental run cannot overwrite real data.

## Traceability

- **PRD**: DW-003 (terminal-first with local web UI — every page must be judgeable), DW-024 (observability and control — KPIs, worker history and quota state need data to render).
- **ADR**: ADR-017 (durable store — the seeder's only write surface), ADR-021 (provider eligibility — fake accounts never hold credentials), ADR-025 (knowledge index — entries arrive through the real sync), ADR-029 (module boundaries — scripts import only module `index.ts` ports), ADR-032 (platform data roots — the demo home resolves through `Platform.paths`), ADR-036 (OpenSpec workflow).
- **EXECUTION.md**: §Minimum end-to-end acceptance scenarios — the seeded home exercises the same surfaces scenario 1 (architect plans → workers produce commits) renders, without changing scenario text.
- **GitHub issue**: none yet (issue to be opened by the lead architect at integrate time).
- **Source**: `docs/requirements/OWNER-UI-FEEDBACK-2026-12-15.md` UF-11.

## Owner approval

None required: no new dependency, no spend, no install, no ADR change, no GitHub protected setting. The seeder is a local dev tool writing only inside the caller-supplied `--home` directory.
