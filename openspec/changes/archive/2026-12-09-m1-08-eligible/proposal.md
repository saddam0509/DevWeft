## Why

M1 has no eligibility implementation yet: every later module (scheduler, controller, accounts wiring) will call a pure `eligible()` filter to decide whether a model may run a role in a project. The contract, closed reason set and price classes already exist in the living `provider-eligibility` spec (ADR-021) and were proven by the Point 1 gate (`docs/research/evidence/eligibility_gate.mjs`, 23/23). This change ports that gate into the `models` module as typed TypeScript (M1-08, GitHub #24), keeping every gate case, so later tasks build on a tested function instead of re-deriving the rules.

## What Changes

- New `models` module port (`packages/devweft/src/models/index.ts`): the `Reason` union in canonical order, candidate/policy/context types, `priceClass()`, `eligible(candidate, ctx)`, and `recoveryCandidates(failed, candidates, ctx)`. Pure and deterministic, no I/O, no network, no model calls; Node built-ins only (in fact, no imports at all).
- `eligible()` reports every applicable reason in one call, in the canonical declared order; `eligible` is true exactly when `reasons` is empty.
- Price classes: `local` access or both costs zero is `free`; any positive stated cost is `paid`; missing or partial cost is `unknown`, never `free`. Under `free-only`, paid (`spend-paid`) and unknown (`spend-unknown`) are excluded; under `budget`, unknown is excluded unless its `provider/model` key is in `policy.approvedUnknown` (`price-unknown-unapproved`), and paid gets no spend reason.
- Access gate (authorised classes only, else `access-unverified`), listed-only (`not-listed`), capability fit (`no-tool-calls` for workers only, `context-too-small`, `no-reasoning` when required), training consent (`training-consent-missing`), account state (`signed-out`, `limit-paused` with expired pauses not blocking), and project allow/deny lists with deny winning (`denied`; `not-allowed` only when not denied).
- MODIFIED delta for `provider-eligibility`: re-states the requirements this task implements, copied scenario-for-scenario from the living spec, and records the two behaviours the archived design left ambiguous (absent account; key in both allow and deny) as settled. No requirement wording changes.
- Tests-first: `eligible.test.ts` ports all 23 gate checks plus the living-spec scenarios the gate did not cover (canonical-order exact array, deny-wins-over-allow exact reasons, same-inputs-same-output, missing/partial price classes, `access-unverified` before a reviewed local overlay entry, budget-amounts-outside-eligible, merit-outside-eligible).

## Impact

- PRD: DW-011, DW-021, DW-023.
- ADR-021 (provider catalogue, eligibility and accounts), ADR-038 (integration-first strategy), ADR-039 (development operations). No ADR conflicts.
- GitHub #24.
- EXECUTION.md scenarios: 1, 2, 4, 5 (same traceability as the archived `provider-catalogue-eligibility` design).

## Out of scope

- Catalogue loading and the models.dev snapshot (M2); reading the configured candidate (M1-11).
- Budget amounts and per-task cost ceilings (enforced outside `eligible()`, scheduler change); merit ranking (M2).
- The `devweft doctor`/CLI rendering and project-setup consent prompt (M1-11 and later); overlay verification against upstream (recurring reviewable task, archived design open question 2).

## Owner approval required

None. No new dependency, no ADR change, no spend, no install, no GitHub settings change.
