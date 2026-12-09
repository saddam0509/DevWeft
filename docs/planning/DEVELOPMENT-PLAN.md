# Development plan (Point 5)

Status: drafted by the lead architect on 2026-12-09. M1 starts only when the owner approves the stage transition and the M1 entry items below.

Sources:

- Releases and gates: [ADR-028](../decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md).
- Capabilities: [`openspec/specs/`](../../openspec/specs/), 32 living specs.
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
| 0.1 | **M1 walking skeleton** | `configuration`, `platform`, `logging`, store, `task-lifecycle`, `controller-recovery`, `client-api` (local admission, envelope, version, SSE), `cli`, `worker-sandbox` (Linux L0 and L1), `worker-execution` (one runner), `provider-eligibility` (pure `eligible()` only) | 8, 9, 10 |
| 0.2 | **M2 multi-provider** | `provider-catalogue`, `provider-eligibility` (full), `provider-accounts`, `merit-ranking`, `architect-leadership` | 1, 2, 3, 4 |
| 0.3 | **M3–M4 capabilities and approval** | `skill-intake`, `skill-registry`, `knowledge-index`, `knowledge-search`, `browser-manager`, `test-evidence`, `git-remote`, `project-onboarding` | 6, 7 |
| 0.4 | **M5 interfaces** | `web-ui`, `tui`, `learning-support` (views) | UI over 1–10 |
| 0.5 | **M6 packaging and reach** | SEA packaging, OS-matrix CI, `worker-sandbox` (macOS L1, Windows L0), `device-profile`, `local-models`, `learning-support` (student preset) | 4 and 5 on every Tier 1–2 OS |
| 1.0 | **M7 hardening** | `remote-access`, `plugin-host`, `plugin-intake`, `specialist-integrations`, `third-party-transparency`, security policy, release integrity | all ten; no open high-severity findings |

## M1 tasks

| Id | Task | Capabilities | Depends on | Wave |
|---|---|---|---|---|
| M1-01 | Repository scaffold: workspace packages (`core`, `cli`, `plugin-api`), strict TypeScript on Node 24, `node:test` runner, lint, scripts | — (ADR-016) | owner approval E2 | 1 |
| M1-02 | CI: typecheck, lint, unit tests, secret scan, licence check, `openspec validate --all --strict` gate | `third-party-transparency` (CI licence check only) | M1-01, E3 | 2 |
| M1-03 | Platform roots, configuration with tighten-only rule, logging and redactor, `doctor` registry | `platform`, `configuration`, `logging` | M1-01 | 2 |
| M1-04 | Store: `node:sqlite`, WAL, single writer, forward-only migrations, `events` table, fenced leases | store (ADR-017), parts of `task-lifecycle` and `controller-recovery` | M1-03 | 3 |
| M1-05 | Sandbox backend on Linux: L0 (environment allowlist, process-group kill, cgroup limits) and L1 (bubblewrap); levels in `doctor` | `worker-sandbox` | M1-03 | 3 |
| M1-06 | Task state machine and scheduler, task contract, leases with fencing tokens | `task-lifecycle` | M1-04 | 4 |
| M1-07 | Loopback API: admission (token file, Host and Origin checks), error envelope, `/v1/version`, SSE resumed by `Last-Event-ID` | `client-api` (local only) | M1-03, M1-04 | 4 |
| M1-08 | Pure `eligible()` with one configured candidate | `provider-eligibility` (core) | M1-04 | 4 |
| M1-09 | Per-task checkout: `git clone --shared`, task branch, commits; main untouched | `task-lifecycle` (checkout) | M1-06 | 5 |
| M1-10 | Worker adapter over Ordewell `StructuredRunner` with OpenCode, MCP `task_complete` and `checkpoint`, exit mapping | `worker-execution` | M1-05, M1-06, M1-08, E4 | 5 |
| M1-11 | CLI: `status`, `tasks`, `task plan/list/status/review/resume`, `logs -f`, `doctor`, exit codes, `--json` | `cli` | M1-07 | 5 |
| M1-12 | Restart reconciliation of leases, checkpoints and pending work | `controller-recovery` | M1-06, M1-10 | 6 |
| M1-13 | Release 0.1 gate: scenarios 8, 9 and 10 run by the owner; notices file; SBOM and checksums | `third-party-transparency` (notices, SBOM) | all | 7 |

Up to four tasks run in parallel per wave (ADR-036 concurrency). Within a wave, tasks touch disjoint packages or modules.

## M1 entry: owner approvals required

| # | Item | Why |
|---|---|---|
| E1 | Stage transition from M0 (documentation only) to M1 development | Escalation rule in AGENTS.md |
| E2 | Development dependencies for the scaffold: `typescript` and one lint tool, exact versions with licences reviewed in M1-01 | New dependencies |
| E3 | GitHub Actions on the public repository (free tier) for CI | New external service in use |
| E4 | `@ordewell/core` 0.16.0 install: the scratch-folder side-effect and size check (parked item 8), then the exact pin (ADR-030) | Dependency install |
| E5 | Optional before 0.1: apply the `main` ruleset and an agent token limited to `task/*` and `ai/*` (parked item 5) | GitHub settings |

Remaining parked items (SkillSpector, XERJ and Graphify adapters, Lightpanda, remote transport, code signing, keychain method) block later milestones, not M1.

## Risks

- Free-model workers (OmniRoute) vary in quality. Mitigation: small tasks, tests first, review of the actual diff, corrections delegated back to the worker.
- Ordewell API drift. Mitigation: exact pin, with imports only through the adapter and the MCP host (ADR-030).
- Unverified platform claims. Mitigation: nothing is claimed for an OS without a test on it (ADR-023).
