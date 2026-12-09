## 1. Tests first (port of the Point 1 gate)

- [x] 1.1 `packages/devweft/src/models/eligible.test.ts`: port all 23 `eligibility_gate.mjs` checks to `node:test`, asserting on `eligible(candidate, ctx)` results (reasons arrays) with synthetic candidates covering free-tool, paid, no-cost, no-tool, and small-context entries; run and confirm failure (module does not exist yet).
- [x] 1.2 Living-spec scenarios not in the gate: exact canonical-order array `[not-listed, spend-paid, signed-out]`; all-reasons-together closed-set case; deny-wins exact reasons (no `not-allowed`); local-with-no-price is free; missing/partial price is `unknown` (direct `priceClass` assertions); overlay-stated training on `api-key` needs consent; absent account gives no account reason; paid-under-budget has no price reason (outside-eligible ceilings); denied candidate with a merit-like extra field still reports `denied`; repeated-call determinism; unreachable-provider candidate returns purely from inputs.

## 2. Implementation

- [x] 2.1 `packages/devweft/src/models/index.ts`: export the `Reason` union (canonical order), `AUTHORISED_ACCESS`, candidate/context/policy/project/account/overlay/entry types, `priceClass(entry, access)`, `eligible(candidate, ctx)`, and `recoveryCandidates(failed, candidates, ctx)`. No imports, no I/O, erasable TypeScript only.
- [x] 2.2 Checks evaluated in canonical order with all applicable reasons pushed; spend reasons from price class and `policy.spend`; `not-allowed` suppressed when denied; account reasons only when an account is present.

## 3. Verification

- [x] 3.1 `npm run check` passes (boundary check + full `node:test` suite): 47 tests, 47 pass, 0 fail.
- [x] 3.2 `openspec validate m1-08-eligible --strict` passes: "Change 'm1-08-eligible' is valid".

## Out of scope (later tasks)

- Catalogue loading and models.dev snapshot (M2); reading the configured candidate (M1-11).
- Budget amounts and per-task cost ceilings (scheduler, `task-lifecycle-controller`); merit ranking (M2/DW-008).
- Project-setup consent prompt ("asked once at setup" scenario); overlay verification against upstream.
