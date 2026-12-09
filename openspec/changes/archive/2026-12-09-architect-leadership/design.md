# Design

## Context

See proposal.md (Why) for motivation and the specs for requirements. This design consumes, without redefining: `eligible()`, the candidate shape and `ctx` (`provider-eligibility`), account limit readings (`provider-accounts`), fencing and reconciliation (`controller-recovery`), and the task-lifecycle rules. It implements the continuity behaviour in ARCHITECTURE.md ("Continuity and failure": an unavailable architect must not stop already-approved work; no new architectural decisions are invented where no leader exists) and EXECUTION.md scenarios 2 (quota exhaustion transfers leadership; both unavailable, ready tasks still finish) and 4 (free-only single model). It relies on ADR-021 (eligibility and merit-only-on-eligible-set), ADR-017 (`node:sqlite` behind the Store port, monotonic fencing tokens, compare-and-set lease acquisition, single controller writer), and ADR-015 (no same-provider failover or pooling; the gateway is optional and not involved here). M0 is documentation only; no code is written by this change.

## Goals / Non-Goals

**Goals:**

- Define exactly one leadership lease per project, acquired and transferred by compare-and-set with a monotonic fencing token.
- Define the handover sequence on leader ineligibility, ending with refusal of the old token.
- Define ranking over the already-eligible set only, from declared inputs, with a total deterministic order and per-input contributions.
- Keep ranking, handover and vacancy free of model calls and paid fallback.

**Non-Goals:**

- Multi-architect consensus or voting; model benchmarking (proposal Out of scope).
- Changing `eligible()`, fencing semantics, or the task-lifecycle rules (consumed, not modified).
- Choosing the anti-flap hold value or ranking weights (Config; see Open Questions).

## Decisions

### Shared contracts (from proposal, verbatim)

- `rank(candidates, ctx) -> [{ candidate, score, contributions: { input: number } }]`. `candidates` must already have passed `eligible()`. The order is stable for equal input.
- The leadership lease `{ projectId, holder: candidateId, token, expiresAt }`, under the same fencing rules as task leases.
- Event kinds `leadership.acquired`, `leadership.transferred` and `leadership.vacant`.

### Leadership lease storage and fencing

A new project-scoped `leadership` table in the ADR-017 store (one row per project, `project_id` set), written only by the controller. `token` is monotonic per project and strictly increases on every acquisition or transfer; it is never reused. Acquisition and transfer are compare-and-set on the current token, mirroring task leases (ADR-017). Writes carrying an older token are refused under the stale-writer rule in `controller-recovery`. Renewal extends `expiresAt` with the current token and does not change the token. No platform difference: token and time comparisons read stored values through the Store port, identical on Linux, macOS and Windows (ADR-023).

### Handover sequence

1. **Detect ineligible.** The scheduler re-evaluates the current leader with `eligible()` from stored account state (`limit_pauses` and sign-in state from `provider-accounts`, read only from official stores or documented endpoints per ADR-021; no probing model calls). Limit pause, signed-out and denied are the expected causes.
2. **New fenced token.** The scheduler selects the successor — next eligible candidate in the configured named order, or rank #1 of the eligible set in automatic mode, skipping ineligible candidates — and compare-and-set updates the lease with the successor as holder, a strictly greater token, and a renewed `expiresAt`.
3. **Transferred event.** A `leadership.transferred` event is appended recording old holder, new holder, both tokens, and the ineligibility reason.
4. **Old token refused.** Any later write carrying the old token is refused as a stale writer (`controller-recovery`), and the refusal is recorded.

If no candidate is eligible, step 2 has no successor: a `leadership.vacant` event records the vacancy and the eligibility reasons, and the scheduler continues under the "Work continues without an architect" rule in `task-lifecycle` (it makes no new architectural decisions). First acquisition of a project records `leadership.acquired`.

### Stored-state-only resumption

The new leader reads plans, tasks and the review queue from the store. There is no context-transfer channel between leaders: anything not stored does not exist for the successor, and tasks blocked on an unmet decision stay `blocked` until the decision is recorded (DW-010).

### Ranking inputs and deterministic tie-break

`rank()` receives only candidates already judged eligible. Each input contributes a number in `[0, 1]`; `score` is the sum of contributions. Default weights are equal (1 per input); weights are project Config (see Open Questions).

| # | Input | Source | Contribution |
|---|---|---|---|
| 1 | Task required capabilities | Task requirements in `ctx` for the role | Degree to which the candidate's catalogue entry meets the required capabilities |
| 2 | Catalogue data (context, reasoning, tool calls) | ADR-021 catalogue layers for `provider/model` | Capability headroom over the task minimums (e.g. context ≥ required minimum) |
| 3 | Recorded outcomes per role (review pass rate) | Review history in the store for the candidate and role | Pass rate for that role; candidates without history score a neutral mid-value, never zero |
| 4 | User preference order | Project leadership configuration named order | Earlier named candidate scores higher; unlisted candidates score lowest on this input |
| 5 | Current account headroom | `provider-accounts` sign-in and `limit_pauses` readings | Remaining headroom before the next known limit; affects score only, never eligibility |

Ordering is total and deterministic:

1. Higher `score` first.
2. User preference index ascending (named-list position; candidates absent from a named list sort after all named ones).
3. `provider/model` key ascending, lexicographic byte order.
4. Candidate id ascending, lexicographic byte order.

`explain` reports each candidate's per-input contributions plus the tie-break keys that decided its position. In free-only single-model mode the eligible set has one candidate, so the ranking is that model alone and shared-model tasks run sequentially (EXECUTION scenario 4).

### Anti-flap hold time (Config)

Anti-flap is a project Config key, `leadership.minHoldMs`, holding a duration. The current holder keeps leadership until `minHoldMs` has elapsed since acquisition, even if a preferred candidate recovers eligibility earlier. The hold never blocks handover away from an ineligible leader, and does not apply while the lease is vacant (there is no holder to protect). The value is an open question (below).

## Risks / Trade-offs

- [Hold time too long delays return to a preferred leader] → Value is Config per project; handover away from an ineligible leader is never delayed.
- [Tie-break by key looks arbitrary] → It is stable and auditable; `explain` shows the deciding keys, unlike hidden input order.
- [Score ties between named and unlisted candidates] → Preference index breaks ties before the key, so the user's named order wins ties.
- [Stale readings delay handover detection] → Limit state comes only from official stores (ADR-021) and token checks use compare-and-set, so a late transfer still fences the old leader atomically.
- [Equal default weights may not reflect user priorities] → Weights are Config; the open question records whether defaults need lead-architect approval before M1.

## Open Questions

- **Anti-flap value:** `leadership.minHoldMs` needs a duration (candidate: minutes, not seconds). Owner: lead architect. Does not change specs; only the Config default.
- **Ranking weights and normalisation:** equal weights are assumed above. Confirm defaults, and whether per-role recorded-outcome history needs a minimum sample before the pass-rate input counts. Does not change the contract shape.
- **DW-007 "multiple architects":** DW-007 ("Dynamic single or multiple architects") is read here as sequentially replaceable leaders (named succession order), consistent with ADR-021's "user-defined or automatic eligible models". If concurrent co-lesders were intended, this proposal and ADR-021 would need amendment; no silent divergence.
- **Leadership lease renewal interval:** the heartbeat interval for renewing `expiresAt`, mirroring task leases (ADR-017), needs a duration value (Config, e.g. `leadership.renewalIntervalMs`). Expiry, stale-writer refusal and restart reconciliation behaviour are specified in the `architect-leadership` spec; this question asks only for the interval value.
