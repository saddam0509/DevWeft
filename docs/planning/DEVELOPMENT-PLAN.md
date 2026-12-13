# Development plan (Point 5)

> **Current programme (2026-12-13):** the owner's master mandate is the authoritative remaining work — see [MASTER-PROGRAMME](MASTER-PROGRAMME.md) (requirements MM-01…MM-20, workstreams A–N, gates A–H, master task register). The milestone tables below are the historical M1–M7 record.

Status: revised 2026-12-09 for the integration-first architecture ([ADR-038](../decisions/ADR-038-INTEGRATION-FIRST.md), [matrix](../architecture/INTEGRATION-MATRIX.md)). The owner authorised application development on 2026-12-09. Development operations: [ADR-039](../decisions/ADR-039-DEVELOPMENT-OPERATIONS.md); owner items: [OWNER-ACTIONS](../operations/OWNER-ACTIONS.md).

Sources:

- Releases and gates: [ADR-028](../decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md).
- Capabilities: [`openspec/specs/`](../../openspec/specs/), 32 living specs at Point 5 revision (2026-12-09, historical; current total verified at HEAD `60ad0ae`: `openspec validate --all --strict` = 46 passed, 0 failed — IMPL-AUDIT-07).
- Coverage: [TRACEABILITY.md](../requirements/TRACEABILITY.md).
- Architecture: [TECHNICAL-ARCHITECTURE.md](../architecture/TECHNICAL-ARCHITECTURE.md).

## How work flows

Each task below becomes one OpenSpec implementation change, on branch `task/<id>-<slug>` in its own worktree (ADR-028, ADR-036). The change works through the living capability specs it implements and settles the open questions recorded in their archived `design.md`. A task is done when:

- the CI gates pass;
- the spec scenarios it claims are covered by tests;
- the lead architect has reviewed the diff and rerun the checks.

Reviewed work is merged into `ai/integration`. Only the owner merges to `main`.

## Milestones

| Release | Milestone | Epics (capabilities) | Scenarios to demonstrate |
|---|---|---|---|
| 0.1 | **M1 walking skeleton** | `configuration`, `platform`, `logging`, store, `task-lifecycle`, `controller-recovery`, `client-api` (local admission, envelope, version, SSE), `cli`, `worker-sandbox` (Linux L0 and L1 for processes DevWeft starts), `worker-execution` (`ExecutionBackend` over Agent Manager, one CLI), `provider-eligibility` (pure `eligible()` only) | 8, 9, 10 |
| 0.2 | **M2 multi-provider** | `provider-catalogue`, `provider-eligibility` (full), `provider-accounts`, `merit-ranking`, `architect-leadership` | 1, 2, 3, 4 |
| 0.3 | **M3–M4 capabilities and approval** | `skill-intake`, `skill-registry`, `knowledge-index`, `knowledge-search`, `browser-manager`, `test-evidence`, `git-remote`, `project-onboarding` | 6, 7 |
| 0.4 | **M5 interfaces** | `web-ui`, `tui`, `learning-support` (views) | UI over 1–10 |
| 0.5 | **M6 packaging and reach** | SEA packaging, OS-matrix CI, `worker-sandbox` (macOS L1, Windows L0), `device-profile`, `local-models`, `learning-support` (student preset) | 4 and 5 on every Tier 1–2 OS |
| 1.0 | **M7 hardening** | `remote-access`, `plugin-host`, `plugin-intake`, `specialist-integrations`, `third-party-transparency`, security policy, release integrity | all ten; no open high-severity findings |

## M1 tasks

| Id | Task | Capabilities | Depends on | Wave |
|---|---|---|---|---|
| M1-01 | Repository scaffold per ADR-029: npm workspace root, `packages/devweft` with port folders, TypeScript run natively by Node 24 (erasable syntax only), `node:test`, `npm test` and `npm run check` scripts, zero dependencies. `tsc` and lint are added when OA-1 is approved | — (ADR-016, ADR-029) | — | 1 |
| M1-02 | CI: unit tests, secret scan, licence check, `openspec validate --all --strict`; typecheck and lint once OA-1 lands | `third-party-transparency` (CI licence check only) | M1-01, OA-2 (blocked) | 2 |
| M1-03 | Platform roots, configuration with tighten-only rule, logging and redactor, `doctor` registry | `platform`, `configuration`, `logging` | M1-01 | 2 |
| M1-04 | Store: `node:sqlite`, WAL, single writer, forward-only migrations, `events` table, fenced leases | store (ADR-017), parts of `task-lifecycle` and `controller-recovery` | M1-03 | 3 |
| M1-05 | Sandbox backend on Linux: L0 (environment allowlist, process-group kill, cgroup limits) and L1 (bubblewrap); levels in `doctor` | `worker-sandbox` | M1-01 (`doctor` wiring in M1-11) | 2 |
| M1-06 | Task state machine and scheduler, task contract, leases with fencing tokens | `task-lifecycle` | M1-04 | 4 |
| M1-07 | Loopback API: admission (token file, Host and Origin checks), error envelope, `/v1/version`, SSE resumed by `Last-Event-ID` | `client-api` (local only) | M1-03, M1-04 | 4 |
| M1-08 | Pure `eligible()` with one configured candidate | `provider-eligibility` (core) | M1-01 (configured candidate read in M1-11) | 2 |
| M1-09 | Per-task checkout: `git clone --shared`, task branch, commits; main untouched | `task-lifecycle` (checkout) | M1-06 | 5 |
| M1-10 | `ExecutionBackend` port and `process` adapter: OpenCode headless (`opencode run`) through `SandboxBackend`, MCP `task_complete` and `checkpoint`, exit mapping, CLI version check | `worker-execution` | M1-05, M1-06, M1-08, M1-09 | 6 |
| M1-11 | CLI: `status`, `tasks`, `task plan/list/status/review/resume`, `logs -f`, `doctor`, exit codes, `--json` | `cli` | M1-07 | 5 |
| M1-12 | Restart reconciliation of leases, checkpoints and pending work | `controller-recovery` | M1-06, M1-10 | 7 |
| M1-13 | Release 0.1 gate: scenarios 8, 9 and 10 run by the owner; notices file; SBOM and checksums | `third-party-transparency` (notices, SBOM) | all | 8 |

M1-03 runs as three queue tasks, M1-03a platform, M1-03b configuration and M1-03c logging, in disjoint module folders. Waves show dependency order only. There is no fixed worker count: every task whose dependencies have passed review is ready, and workers are started dynamically (ADR-039 §4). Tasks running at the same time touch disjoint module folders.

## M2 tasks

Opened 2026-12-10 after the owner approved M2 (OA-13). Store migration versions are reserved per task so parallel branches stay predictable.

| Id | Task | Capabilities | Depends on | Wave | Issue |
|---|---|---|---|---|---|
| M2-01 | Three-layer catalogue (bundled snapshot, live listing, reviewed overlay table), opt-in refresh, explicit missing-catalogue state, read-only `catalogue` CLI and API. Migration 4 | `provider-catalogue` | M1 | 1 | #32 |
| M2-02 | Evidence-backed candidate resolution and gateway route-member checks (fixture-backed; change `m2-priced-candidate-resolution`) | `provider-eligibility` | M1-08 | 1 | #33 |
| M2-03 | Accounts: identity reference and sign-in state only, limit pauses, no same-provider failover, human-only policy changes. Migration 5 | `provider-accounts` | M1 | 1 | #34 |
| M2-04 | Deterministic, explainable merit ranking over the eligible set | `merit-ranking` | M1-08 | 1 | #35 |
| M2-05 | OmniRoute gateway route-evidence adapter (read-only) | `provider-accounts` (gateway), `provider-eligibility` | M2-02 | 2 | #36 |
| M2-06 | Per-project architect leadership lease: fenced single leader, handover, vacancy, anti-flap, events, expiry. Migration 6 | `architect-leadership` | M1-10, M1-12 | 1 | #37 |
| M2-07 | `agent-manager` ExecutionBackend adapter | `worker-execution` | M1-10, OA-3 (blocked) | — | #38 |
| M2-08 | Serve wiring: candidates from catalogue, accounts and ranking; release 0.2 gate for scenarios 1–4 | all M2 | M2-01 to M2-06 | 3 | — |

## M3 and M4 tasks (release 0.3)

Opened 2026-12-10 while M2-08 runs (owner: "Keep developing more modules and assign workers if possible"). Store migration versions reserved: 7 skill intake, 8 test evidence, 9 git remote, 10 skill registry. The knowledge index uses its own file per project, so it needs no store migration. No task adds a dependency. Engine adapters (Playwright, Lightpanda) and the SkillSpector scanner wait for OA-14 and OA-9.

| Id | Task | Capabilities | Depends on | Wave |
|---|---|---|---|---|
| M3-01 | Per-project FTS5 knowledge index (BM25 always, trigram opt-in, hash sync, secret and noise exclusion) behind the `KnowledgeIndex` port | `knowledge-index` | M1 | 1 |
| M3-02 | `knowledge.search` over MCP, CLI (via API) and read scope; labelled results; fail-safe on corrupt index | `knowledge-search` | M3-01 | 2 |
| M3-03 | Skill intake core: quarantine landing, non-executing inspection, Agent Skills validation, file inventory, licence, tree digest. Migration 7 | `skill-intake` | M1 | 1 |
| M3-04 | Skill intake decisions: scanner port (sealed), incomplete-scan rule, risk classes, approval and per-digest override (local only) | `skill-intake` | M3-03 | 2 |
| M3-05 | Skill registry: approved records, pinned storage, re-verify, per-task activation, revoke, rollback. Migration 10 | `skill-registry` | M3-04 | 3 |
| M3-06 | Test evidence: content-hash store, task and attempt links, tamper check, result classes, redaction. Migration 8 | `test-evidence` | M1 | 1 |
| M3-07 | Browser manager core: engine port, capability declaration, cheapest-qualifying selection, unsupported state, origin allowlist, no silent install. No engine adapter | `browser-manager` | M3-06 | 2 |
| M4-01 | Git remote: no-remote mode, auth method by name only, `checkPush` on every push, no settings changes, no retry loop. Migration 9 | `git-remote` | M1 | 1 |
| M4-02 | Project onboarding: explicit choice, analyse via the index, import specs and issues as draft tasks, idempotent | `project-onboarding` | M3-01, M4-01 | 2 |

## Owner items

The stage transition was granted on 2026-12-09. The remaining reserved items (former E2–E5) are OA-1 to OA-4 in [OWNER-ACTIONS](../operations/OWNER-ACTIONS.md). `@ordewell/core` (former E4) is deferred by ADR-038.

## Later milestones (epic backlog)

Each epic is broken into tasks when its milestone opens, from its living spec and the open questions in its archived `design.md`. Strategy per requirement: [INTEGRATION-MATRIX](../architecture/INTEGRATION-MATRIX.md).

| Milestone | Epic | Strategy | Depends on | Blocked by |
|---|---|---|---|---|
| M2 | Provider catalogue and discovery of installed CLIs | BUILD over Agent Manager's CLI list | M1 | — |
| M2 | Full eligibility with price data, OmniRoute gateway adapter | INTEGRATE + BUILD | M1-08 | — |
| M2 | Accounts, merit ranking | BUILD | catalogue | — |
| M2 | `agent-manager` ExecutionBackend adapter (visible sessions, runner-native label, contract test) | INTEGRATE | M1-10 | OA-3 |
| M2 | Architect leadership lease over `ExecutionBackend` | BUILD | M1-10, M1-12 | — |
| M3 | Knowledge: Graphify adapter, then FTS5 fallback | INTEGRATE, then BUILD | M1 | — |
| M3 | Skill intake and registry | BUILD | M1-05 | SkillSpector optional (OA-9) |
| M3 | Browser and test evidence with Playwright | INTEGRATE | M1-05 | Playwright dependency approval |
| M4 | Git remote checks, project onboarding (OpenSpec import) | INTEGRATE + BUILD | M3 | — |
| M5 | Web UI (`packages/web`) | BUILD | M1-07 | React 19 + Vite dependency approval (ADR-019, OA-16) |
| M6 | SEA packaging, OS-matrix CI, macOS and Windows sandbox, device profile, local models, student preset | INTEGRATE + BUILD | M5 | OA-2, signing (OA-9) |
| M7 | Remote access, plugins, specialist integrations, transparency, hardening | INTEGRATE + BUILD | M6 | remote transport, signing (OA-9) |

## Risks

- Free-model workers (OmniRoute) vary in quality. Mitigation: small tasks, tests first, review of the actual diff, corrections delegated back to the worker.
- Agent Manager CLI drift. Mitigation: calls only through `ExecutionBackend`, a version check at start, and a contract test against the installed CLI (ADR-038).
- Unverified platform claims. Mitigation: nothing is claimed for an OS without a test on it (ADR-023).
