# ADR-028 — Release milestones, validation gates and branch policy

Date: 2026-12-08 | Status: **Accepted** (recorded as proposed while the owner was away; owner ratified 2026-12-08: "Ratify all"; resolves DW-ADR-012; applying the GitHub ruleset is parked for the owner) | Decision owner: DevWeft product owner.

## Context

ROADMAP.md lists M0–M7 without release cuts; EXECUTION.md lists ten end-to-end acceptance scenarios and leaves thresholds open. Rules already agreed: main untouched without owner approval, no autonomous merge into human-controlled branches, targeted deterministic tests with risk-based integration gates, no paid model calls without approval, no secrets in Git. ADR-023 fixes the CI OS matrix.

## Evidence

- Repository (GitHub API, 2026-12-08): public, default branch `main`, **no branch protection** (`404 Branch not protected`).
- GitHub docs (read 2026-12-08): rulesets are available for public repositories on GitHub Free; bypass permissions are granted per ruleset.
- GitHub does not let a pull request's author approve it, so a required-approval rule blocks a sole maintainer.
- Existing gate scripts in `docs/research/evidence/` are deterministic and need no network, secrets or model calls (store, IPC, eligibility, sandbox, skill intake, knowledge, browser, remote): suitable as CI checks once ported into the codebase.

## Alternatives

A. **Pre-1.0 milestone releases with fixed scenario gates; per-change CI checks; GitHub ruleset on `main` with no agent bypass. Chosen.**
B. Continuous releases from `main`. Rejected: no stable point for students; acceptance scenarios need bounded manual runs.
C. Required human approvals on `main` now. Rejected while there is one maintainer (self-approval impossible); enable when a second maintainer joins.

## Decision

### Releases (semantic versions, pre-1.0: each minor = one milestone)

| Release | Milestone | Must demonstrate (EXECUTION scenarios) |
|---|---|---|
| 0.1 | M1 walking skeleton: CLI, controller, store, one runner, shared-clone checkout, L1 sandbox on Linux | 8, 9, 10 (one real task committed on a task branch; main untouched; restart reconciles) |
| 0.2 | M2 multi-provider dispatch, catalogue and eligibility, no-spend mode, recovery | 1, 2, 3, 4 |
| 0.3 | M3–M4 skill intake, knowledge index, browser manager, approval workflow | 6, 7 |
| 0.4 | M5 web UI and TUI | UI over 1–10 |
| 0.5 | M6 SEA packaging on Tier 1–2, OS matrix CI, student free-only path | 4 and 5 on every Tier 1–2 OS |
| 1.0 | M7 remote access, plugin interfaces, security policy, release integrity | all ten; no open high-severity findings |

- Before 1.0 there is no API compatibility promise, but store migrations are forward-only and tested on upgrade.

### Validation gates

- **Every pull request (CI):** strict typecheck, lint, unit tests of changed modules, the evidence gates of touched subsystems with their mutants killed, secret scan, licence check of new dependencies (MIT, Apache-2.0, BSD, ISC, MPL-2.0 pass; anything else needs owner review), no network to third-party services, no model calls, no secrets in CI.
- **Release:** full gate suite on the ADR-023 matrix; the milestone's scenarios run by the owner with a bounded budget (free or owner-approved models only); SBOM and SHA-256 checksums published; release notes list every unverified item.
- **Real-agent tests** never run in CI; they run locally and are triggered by the owner.

### Branch policy

- **`main`:** GitHub ruleset — changes only by pull request; required status checks; no force push; no deletion; linear history. Required approvals: 0 while there is one maintainer, 1 (CODEOWNERS = owner) once a second maintainer exists. Bypass: owner only; never an agent identity.
- **Branch names:** `task/<id>-<slug>` (one per task, ADR-022), `ai/integration` (architect merges reviewed task work, EXECUTION.md), `docs/*` (planning), `release/<x.y>` when needed.
- **Agent credentials:** a GitHub App or fine-grained token limited to pushing `task/*` and `ai/*`; cannot change settings or merge to `main`.

## Consequences

- The first release proves a real outcome early (0.1), matching the roadmap rule against infrastructure detours.
- With 0 required approvals, `main` protection relies on PR + checks + no agent bypass until a second maintainer joins.
- Parked for the owner: applying the ruleset (repository settings change), the GitHub App/token setup, commit signing, release signing (ADR-023).

## Reversal

Milestone contents and thresholds can be re-cut per release; the ruleset can be edited without code changes.

## Amendment 2026-12-10: licence expressions

Owner decision: the licence check reads SPDX expressions as SPDX defines them. An `OR` expression passes when at least one option is on the allowlist (the dependency is used under that licence); an `AND` expression passes only when every part is allowed; brackets group. Unknown ids, `WITH` clauses and malformed expressions fail as undetectable, and expressions with no allowed option still need an owner exception. Notices keep the full expression. OpenSpec change `licence-or-expressions`; prompted by `type-fest@5.10.0` `(MIT OR CC0-1.0)` (M5-03, #65).

## Amendment 2026-12-23: one-click merge of ai/integration (owner decision)

The owner asked for a one-click "Merge into main" button in the web app (2026-12-23: "add the one-click merge into main button"). For a **user's own project**, a local human may now ask DevWeft to merge `ai/integration` into the project's target branch (`POST /v1/projects/:id/merge-integration`, local human principal only, `approve` scope; remote and agent principals are refused). Safeguards: conflicts are detected before anything is written; a checked-out target with uncommitted tracked changes is refused; a failed merge is aborted so the target is unchanged; every merge is recorded as an `integration-merged` event. Agents still never merge on their own, and DevWeft's own repository policy (rulesets, `main` by pull request only) is unchanged.

## Amendment 2027-01-02: opt-in automatic integration (owner decision)

The owner asked for an opt-in alternative to manual integration (2027-01-02: "I initially planned never auto merge but for some people this might be annoying. So I would like to have that option."). For a **user's own project**, each project has one integration mode, stored by the controller and `manual` by default:

- **Manual:** a person passes the review and integrates.
- **After review:** when a person passes the review, the controller integrates that task into `ai/integration`.
- **Fully automatic:** the controller may record the passing review and integrate into `ai/integration` without a person, only when the project's confirmed checks pass on the exact merged result, the change touches no protected path, the worker and checks ran at sandbox level L1 or stronger, and an AI review returns an explicit pass for that same commit.

In fully automatic mode any doubt leaves the task for human review; the controller never rejects work or resolves conflicts on its own. Every automatic decision is audited, and a person can undo an integration that has not reached the target branch.

This qualifies "Agents still never merge on their own" in the 2026-12-23 amendment for `ai/integration` only. Workers still cannot merge. Merging into the target branch and `approve-merge` still need a human action each time, and nothing is pushed automatically. DevWeft's own repository policy (rulesets, `main` by pull request only) is unchanged.

OpenSpec changes: `auto-integrate`, `pinned-review-and-undo`, `full-auto-integrate`.

## Amendment 2027-01-02: user-chosen pull request target and other Git hosts (owner decision)

For a user's own project, a local human with the `open-pr` scope approved may open a pull or merge request against a target branch they choose, for example `main` or `develop`. `ai/integration` stays the default. Opening a request does not merge it, does not enable auto-merge on the host and does not widen `checkPush`: DevWeft still pushes only `task/<id>-<slug>` and `ai/integration`, never `main`, and never forces. The same rules apply on GitHub, GitLab, Gitea/Forgejo and Bitbucket. DevWeft's own repository policy is unchanged. Delivered by OpenSpec change `git-accounts-and-hosts`.
