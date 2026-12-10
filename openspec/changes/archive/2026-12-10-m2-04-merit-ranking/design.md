# Design: Pure deterministic merit ranking (M2-04)

## Inputs and authority

- Living specs: `openspec/specs/merit-ranking/spec.md` (DW-008; ADR-021) and `openspec/specs/provider-eligibility/spec.md` requirement "Merit ranking runs only on the eligible set".
- Archived design: `openspec/changes/archive/2026-12-09-architect-leadership/design.md` § "Ranking inputs and deterministic tie-break" — the five-input table, equal default weights, neutral mid-value for candidates without history, and the four-step tie-break. Its open questions on weights/minimum sample are settled below.
- Archived design: `openspec/changes/archive/2026-12-09-m1-08-eligible/design.md` OQ5 — merit scoring deliberately kept out of `eligible()`; ranking runs on the eligible set in a later change (this one).
- Module port: `Candidate`, `EligibilityContext`, `eligible()` from `packages/devweft/src/models/index.ts` (ADR-021). Task: M2-04, GitHub #35. PRD DW-008. ADRs ADR-021, ADR-038.

## Contract implemented

```
rank(candidates, ctx) -> RankedCandidate[]     // eligible subset only, best first
explain(entry) -> RankExplanation             // contributions + deciding tie-break keys
```

Types (in `packages/devweft/src/ranking/index.ts`, the port):

- `RankedCandidate`: `{ candidate, key, score, contributions, preferenceIndex }` — `candidate` is the original object, `key` is `provider/model`, `contributions` has exactly the five input names below, each a weighted number in `[0,1]`; `score` is their sum. `preferenceIndex` is the 0-based position in `ctx.preferenceOrder`, or `Infinity` when unlisted (declared, inspectable; it is also tie-break step 2).
- `RankContext extends EligibilityContext` with: `requiredCapabilities: readonly string[]`, `preferenceOrder: readonly string[]`, `passRates: ReadonlyMap<string, number>` or `Readonly<Record<string, number>>` keyed by `provider/model` for the ctx role, `headroom: ReadonlyMap<string, number>` or record keyed by `provider/model` (fraction in `[0,1]`), `weights?` (per-input multipliers, default 1 each).
- `RankExplanation`: `{ key, candidate, score, contributions, preferenceIndex, tieBreak: string[] }` — `tieBreak` names, in order, the comparisons that decided this entry's position against its neighbours.

## Eligibility boundary (defensive filter)

`rank()` runs `eligible(candidate, ctx)` on every input and drops failures before scoring. The living spec says ranking SHALL run only on the eligible set and SHALL NOT make an ineligible candidate eligible; filtering inside `rank()` makes that structurally true — a caller that passes the raw pool cannot leak an ineligible candidate into the ranking, and an empty pool (or all-ineligible pool) returns `[]`. Eligibility reasons stay inside `eligible()` and are not re-surfaced here. `provider-eligibility`'s "Merit ranking runs only on the eligible set" requirement is covered by a test: a denied high-merit candidate is absent from the ranking and `eligible()` still reports `denied`.

## The five declared inputs

Each contributes `weight × value`, `value ∈ [0,1]`, so contributions sum to `score` by construction. Only these five — no hidden state, no network, no clock (`ctx.now` rides along inside `EligibilityContext` for `eligible()`, never read by scoring):

1. `capability` — fraction of `ctx.requiredCapabilities` the catalogue entry meets. Measured capabilities come from the entry's existing fields, extended with two optional capability lists on a ranking-local extension type (entries are `ModelEntry` with an index signature, so extra fields ride along): `capabilities?: string[]` (task-fit tags a caller/catalogue supplies), plus the boolean/tier facts `eligible()` already reads. A required capability named `tool-calls` is met iff `entry.tool_call === true`; `reasoning` iff `entry.reasoning === true`; `context` iff `entry.limit.context >= ctx.minContext`; any other name is met iff it appears in `entry.capabilities`. With no required capabilities the value is 1 (no requirement to fail). This makes "better-fitting candidate scores higher on the capability input" directly testable, and keeps catalogue headroom (input 2) a separate concern.
2. `catalogue` — headroom over the role minimums `ctx` already declares: `context` is the saturating ratio `r/(r+1)` with `r = entry.limit.context / max(ctx.minContext, 1)`, so exactly at the minimum scores 0.5, double scores 2/3, and the value keeps rising towards 1 instead of flat-lining at the minimum; `toolCalls` = 1 iff `tool_call === true` (workers) else inert 0.5 when the role does not need tools; `reasoning` = 1 iff required-and-true or not-required, 0.5 if required-but-false (unreachable for eligible workers/architects under `requireReasoning`, kept total anyway). The input value is the mean of the three. A candidate with double the minimum context therefore out-scores one at exactly the minimum — headroom, not mere fit (fit is input 1).
3. `passRate` — `ctx.passRates[key]` clamped to `[0,1]`; absent key ⇒ neutral 0.5 ("never zero", archived design). No minimum-sample rule in M2: the number of recorded outcomes is the caller's store concern; an absent entry is the neutral case. (Settles the archived open question's sample half.)
4. `preference` — listed candidates score `1 - index/(2·max(1,listedCount))`… simpler and inspectable: `index 0 ⇒ 1`, decreasing linearly to just above 0 for the last listed candidate; unlisted ⇒ 0. Earlier named candidate always scores strictly higher than a later one and than every unlisted one. `preferenceIndex` (position or `Infinity`) is reported separately and used as tie-break step 2.
5. `headroom` — `ctx.headroom[key]` clamped to `[0,1]`; absent ⇒ 0.5 (unknown headroom is neutral, never penalised to zero, mirroring input 3). Affects score only; `eligible()` never sees it.

Defaults are equal weights (1 per input), settling the archived open question's weights half: weights are project Config supplied by the caller in `ctx.weights`, and the module defaults to all-ones. Changing defaults needs a Config decision by the lead architect, not a code change to the contract shape.

Out-of-range caller numbers are clamped into `[0,1]` rather than rejected: ranking is a pure scoring function over already-validated store/config data, and clamping keeps a stray `1.4` harmless without hiding it (the clamped value is what `explain` shows).

## Deterministic order and canonical tie-break

Total order, exactly the archived design's, implemented as one comparator:

1. Higher `score` first.
2. `preferenceIndex` ascending (`Infinity` last).
3. `provider/model` key ascending, lexicographic byte order (plain `<` on strings).
4. Candidate id ascending — the candidate's `account.id` when present, else the key again (an eligible set has unique keys in practice; this step only guarantees totality for duplicate-key inputs).

Scores are sums of clamped `[0,1]` values times weights, so equal inputs give bit-identical floats and step 1 ties are exact, not epsilon-based. `Array.prototype.sort` with this total comparator is deterministic regardless of input permutation; the test suite asserts permutation invariance and repeat-call identity (including `JSON.stringify` equality, mirroring `eligible.test.ts`).

## explain()

`explain(entry)` takes a `RankedCandidate` produced by `rank()` and returns the same contributions/score plus `tieBreak`: the ordered list of deciding comparison names for this entry — `['score']` when its score differs from both neighbours, otherwise the first tie-break step that separates it from the neighbour it tied with. It reads only the stored entry — no model or network call (spec scenario "Explanation needs no model call", proven by tests over unreachable providers and by the module importing nothing but the models port).

## Free-only single-model mode

Nothing special-cased: under `spend: 'free-only'` with one eligible model the eligible-filtered pool has one entry, so the ranking is that model alone (spec scenario "Single-model ranking returns one entry"). Sequential execution of tasks sharing the model and "no paid fallback / task waits in `ready`" are controller behaviours (`controller-recovery`, EXECUTION scenario 4) outside this module; this module's half is that a paid candidate is filtered out by `eligible()` and never appears (spec scenario "No paid fallback is introduced"), pinned by a test with a paid candidate that would otherwise out-score the single free model.

## Open questions settled

1. **Archived: ranking weights and normalisation defaults** → equal weights (1 per input) are the module default; callers may supply `ctx.weights`. Each input value is normalised to `[0,1]` before weighting, so contributions are directly comparable and sum to `score`.
2. **Archived: minimum sample before pass-rate counts** → none in the module. Absent pass-rate ⇒ neutral 0.5; sample-size policy belongs to whoever reads the store (M2-08 wiring), not to the pure function.
3. **Archived: DW-007 concurrent co-leaders** → not this change; ranking returns a total order, leadership lease semantics stay in `architect-leadership`/`controller-recovery` where they already live.
4. **Capability vocabulary** (new) → boolean/tier requirements (`tool-calls`, `reasoning`, `context`) read the fields `eligible()` already reads; any other required name matches `entry.capabilities`. This avoids inventing a catalogue schema M2-01/M2-03 own.

## Platform differences

None. Pure logic over injected values; no OS branch, no filesystem, no clock read. Identical on Linux, macOS and Windows (ADR-023). No platform-specific test needed — the same tests run everywhere Node 24 runs.

## Deferred (named, not implemented here)

- Store/CLI/serve wiring of `rank()`/`explain()` (M2-08): reading pass rates and headroom from the store, surfacing explanations in CLI output.
- Weight defaults as project Config keys (config module, later ownership).
