# Design: Pure `eligible()` and recovery-candidate filter (M1-08)

## Inputs and authority

- Living spec: `openspec/specs/provider-eligibility/spec.md` (ADR-021; DW-005–008, DW-011, DW-021, DW-023).
- Archived design: `openspec/changes/archive/2026-12-09-provider-catalogue-eligibility/design.md` — reason conditions table, price-class rules, explicit-approval-before-verification, and five open questions.
- Gate implementation: `docs/research/evidence/eligibility_gate.mjs` (Point 1, 23/23). This change ports it to TypeScript and keeps its cases; the mutation switches (`MUT`) are not ported.
- Task: M1-08 / GitHub #24. PRD DW-011, DW-021, DW-023. ADRs ADR-021, ADR-038, ADR-039.

## Contract implemented

```
eligible(candidate, ctx) -> { eligible: boolean, reasons: Reason[] }   // eligible iff reasons is empty
recoveryCandidates(failed, candidates, ctx) -> Candidate[]              // eligible candidates with provider !== failed.provider
priceClass(entry, access) -> 'free' | 'paid' | 'unknown'
```

Types live in `packages/devweft/src/models/index.ts` (the module port), following the archived design's data shapes:

- `Candidate`: `{ provider, model, entry, listed, overlay?, account? }`
  - `entry`: `{ cost?: { input?: number, output?: number }, limit?: { context?: number }, tool_call?: boolean, reasoning?: boolean }` — the models.dev entry fields `eligible()` reads. Other entry fields are ignored (delta spec scenario: "Merit ranking runs only on the eligible set").
  - `overlay`: `{ access, trainsOnPrompts? }` — absent until a reviewed local overlay entry gives an authorised access class.
  - `account`: `{ id?, signedIn, pausedUntil? }` — `pausedUntil` is a millisecond epoch timestamp joined in at call time from `limit_pauses` (not stored in `accounts`).
- `EligibilityContext` (`ctx`): `{ role: 'architect' | 'worker' | 'reviewer', minContext, requireReasoning?, now, policy: { spend: 'free-only' | 'budget', approvedUnknown }, project: { trainingConsent, allow?, deny? } }`.
  - `approvedUnknown` is a `ReadonlySet<string>` of `provider/model` keys. A `Set` matches the archived design and gate; callers with JSON config convert to a `Set` before calling (M1-11 wiring, out of scope here).
  - `now` is milliseconds since epoch. It is a parameter, never read from the clock, so results are pure and deterministic.

Reason conditions are exactly the archived design's table. Canonical order is the declared union order:

`access-unverified, not-listed, spend-paid, spend-unknown, price-unknown-unapproved, no-tool-calls, context-too-small, no-reasoning, training-consent-missing, signed-out, limit-paused, denied, not-allowed`

This ordering is produced by evaluating checks in that order and pushing reasons as they fire, so every applicable reason is reported in one call, in order, with no sorting step (the delta spec's exact-array scenario pins this).

## Open questions from the archived design, and how this change settles them

1. **Keychain access method** (archived OQ1, owner decision at M1) — not touched by `eligible()`. Out of scope for this task; remains open for the accounts task.
2. **Real overlay entries and provider terms** (archived OQ2) — `eligible()` only reads the overlay entry it is given; an absent overlay yields `access-unverified`, and a human-reviewed local overlay entry with an authorised access class removes that reason (delta scenario "Human-reviewed local overlay entry approves a model before upstream verification"). Writing/verifying overlay entries is a recurring reviewable task, not this change.
3. **Windows/macOS test coverage** (archived OQ3) — `eligible()` is platform-independent pure logic over injected values; there is no OS branch to test per platform. The accounts/keychain part still needs separate tooling at M1 (not this task). No platform differences in this change.
4. **Budget amounts and per-task cost ceilings** (archived OQ4) — settled by the living spec requirement "Budget amounts and per-task cost ceilings are enforced outside eligible()": `ctx.policy` carries only `spend` and `approvedUnknown`; a paid model under `budget` gets no price reason regardless of any ceiling, and no amount/ceiling fields exist in the context type. Mapping amounts/ceilings to the scheduler is that change's concern.
5. **Merit ranking (DW-008)** (archived OQ5) — settled: `eligible()` has no merit input and no scoring; a high-merit but denied model still reports `denied` (delta scenario "High-merit but ineligible model stays ineligible"). Ranking runs on the eligible set only, in a later change.

## Two ambiguities in the archived design, settled here

The gate implementation and the living spec disagree slightly in two places where the gate is the more specific evidence (it ran 23/23). Both are recorded as test-pinned behaviour, not hidden:

1. **Absent account.** The spec says "report `signed-out` when the candidate's account is not signed in". The gate only reports `signed-out` when an account object exists and `signedIn` is false (`if (c.account && !c.account.signedIn)`); `limit-paused` likewise only fires with an account. **Settled:** absence of an account is not a sign-out — no account reason fires. Rationale: account state is supplied by the accounts layer for signed-in flows; a candidate built without an account (e.g. a purely local model) is gated by access/listing/spend instead. The delta spec's signed-out scenario is worded "account present and not signed in" to match; the living spec keeps its shorter wording, which does not contradict this (a missing account is not "not signed in" — it is unknown, and unknown account state is not a reason in the closed set).
2. **Key in both allow and deny.** The spec scenario pins `denied` present and `not-allowed` absent. The gate as written would push both (`deny` check, then allow-length check). **Settled:** deny wins — when the key is denied, `not-allowed` is not reported (the archived design's reason table already says "when a key is in both, only `denied` appears"). The implementation adds the `!denied` guard; the delta spec scenario pins the exact reasons.

## Deferred to later tasks (named in the delta spec, not implemented here)

- "Consent is asked once at project setup" — setup-time prompt behaviour (M1-11/later); `eligible()` only reads the stored `trainingConsent` boolean.
- "Eligibility makes no network or model calls" — proven structurally (the module imports nothing and reads no environment/filesystem; the test asserts equal results for an unreachable-provider candidate) and by the boundary check.
- Catalogue loading, models.dev snapshot, overlay verification, account storage, gateway — other capabilities (M2/M1-11), unchanged.

## References

- ADR-021 — Provider catalogue, model eligibility and account policy
- ADR-038 — Integration-first strategy; ADR-039 — Development operations
- PRD: DW-011, DW-021, DW-023 (spec also traces DW-005–008)
- EXECUTION.md scenarios: 1, 2, 4, 5
- Gate evidence: `docs/research/evidence/eligibility_gate.mjs`
