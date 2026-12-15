# Design

## Context

See proposal.md for motivation. Current state, from Graphify and the living specs:

- `provider-catalogue` owns the three-layer **model** catalogue (models.dev snapshot, live listing, reviewed overlay) and opt-in snapshot refresh. Its tables (`catalogue_snapshot`, `overlay`) are keyed by provider/model and feed `eligible()`.
- `provider-eligibility` owns the pure `eligible()` filter, price classes (`free`/`paid`/`unknown`, ADR-021: unknown = paid), the reviewed overlay file, and recovery candidates. It governs **inference** cost only.
- `specialist-integrations` describes optional process-plugin adapters (manifest `category`/`provides`/`needsModel`, lease-scoped activation, declared network origins). It says whether a tool *may run*, not what it *costs* or whether its free tier still exists.
- None of these record hosting/database/CI/design-tool prices, quotas, trials, card requirements, regions or inactivity rules. Answering those questions today would require inventing facts, which is exactly the failure this catalogue prevents.

Binding constraints: ADR-021 (unknown price = paid), ADR-031 (config — opt-in flags, approved-unknown keys live in validated config), ADR-035 (no telemetry), local-first/single-writer (ADR-017), loopback API (ADR-018).

## Goals / Non-Goals

**Goals:**

- Define a new `free-resource-catalogue` capability: cost classes, record fields, cost estimates, preflight, alternatives, opt-in refresh, and §7.2 seed entries.
- Reuse existing principles: unknown = paid (ADR-021), reviewed evidence with `reviewedBy`/`reviewedAt`/`evidence` discipline from the overlay, opt-in refresh gated by config (ADR-031), no telemetry (ADR-035).
- Keep every scenario deterministic and network-free so a future implementation can prove behaviour with fixtures.

**Non-Goals:**

- No product code in this task (spec only; build after Web UI/TUI acceptance).
- No change to `provider-catalogue`, `provider-eligibility` or `specialist-integrations` requirements.
- No live price verification today; seed entries point at source URLs with review dates and mark unknown limits "verify at implementation".
- No account creation, provisioning, deployment or publishing anywhere in this change.

## Decisions

### D1. New capability, not a MODIFIED requirement on existing specs

**Decision:** Add capability `free-resource-catalogue` with ADDED requirements only; modify nothing in `provider-eligibility`, `provider-catalogue` or `specialist-integrations`.

**Why:** The three neighbours answer different questions with different keys: the model catalogue is provider/model-shaped and snapshot-driven; `eligible()` is a pure per-candidate filter over model evidence; specialist manifests declare capabilities, not prices. Project resources (a hosting plan, a database tier, a CI allowance) have neither a models.dev row nor an overlay entry, and stuffing them into `catalogue_snapshot`/`overlay` would corrupt the inference contracts ADR-021 just settled. A sibling capability keeps each owner coherent and lets the architect review this surface independently.

**Alternatives considered:**

- *MODIFIED `provider-catalogue` to add resource rows alongside model rows* — rejected: mixes two refresh sources (models.dev vs reviewed web evidence), two key shapes, and two failure states (`catalogue_missing` vs stale resource evidence).
- *ADDED requirements on `provider-eligibility`* — rejected: `eligible()` must stay a pure model filter; resource preflight is about provisioning actions, quota and approval scope, not model candidacy.
- *ADDED requirements on `specialist-integrations`* — rejected: a manifest declaring `provides: ["diagram"]` does not state that the tool is free, trial-only or metered; cost governance is orthogonal to activation matching.

### D2. Cost class is a closed seven-value set, separate from model price classes

**Decision:** Cost classes are exactly: `local/open-source`, `free tier`, `trial/credits`, `already-owned subscription`, `metered/paid`, `unknown`, `unavailable`.

**Why:** These are the brief FR-01 classes and they are not reducible to `free`/`paid`/`unknown`: a trial is time-boxed, an already-owned subscription is free only because sunk cost exists, and local/open-source is a different claim from a hosted free tier. Collapsing them would either mark trials free (forbidden) or mark owned subscriptions paid (wrong for preflight). ADR-021's rule still applies at the boundary: `unknown` behaves as paid for any automated action.

**Alternatives considered:**

- *Reuse the model price classes (`free`/`paid`/`unknown`)* — rejected: cannot express trial expiry or already-owned state, both of which preflight must distinguish.

### D3. Records are non-secret evidence; credentials stay in existing services

**Decision:** The record holds only the §7 field list (non-secret metadata). API keys, tokens and account credentials remain in the existing account/keychain services (ADR-041 keychain method); a record references an account indirectly at most via `approval_scope`.

**Why:** Brief §7: "Store only non-secret metadata." It also keeps this catalogue free of a second secrets store and of any temptation to put keys in seed data shipped with a release.

**Alternatives considered:**

- *Store an account reference/key id in the record* — rejected for the spec: indirect references can be designed at implementation time against the accounts port; the spec only forbids secrets in records.

### D4. Estimates are forecasts with assumptions and confidence, never billing

**Decision:** A cost estimate is `{amount?, currency, period, assumptions[], confidence, quota_status}` where `amount` is absent when the price is unknown. UI/API must label it an estimate.

**Why:** FR-03 requires assumptions/confidence/quota next to the figure and a hard line between forecast and actual billing. DevWeft cannot observe most providers' bills; presenting a computed forecast as billing would be a false claim (and QA evidence must stay honest).

**Alternatives considered:**

- *Single "est. $0/mo" string* — rejected: hides assumptions, cannot represent unknown, and invites reading it as a guarantee.

### D5. Preflight is an action gate, not a ranking filter

**Decision:** Preflight answers "may DevWeft initiate this provisioning/usage now?" over one resource + action + approval record, returning allow or a named block reason (`terms-uncertain`, `approval-missing`, `quota-exhausted`, `paid-fallback-possible`, `evidence-stale`, `trial-expired`). It does not rank resources; ranking/recommendation stays a display concern over records that passed trust checks.

**Why:** FR-04/QA-11/QA-12 are about *initiated actions* (create, publish, call), whereas the catalogue's listings are advisory. Conflating them would either block reading a plan (wrong) or allow provisioning from a mere listing (unsafe). This mirrors the existing split: `eligible()` gates leasing, `catalogue` only lists.

**Alternatives considered:**

- *Filter ineligible resources out of all listings* — rejected: users must still see unknown/stale entries with their evidence gaps and local alternatives (FR-05).

### D6. Refresh reuses the catalogue pattern: opt-in config gate, controller-mediated

**Decision:** Refresh is off unless a validated config key (ADR-031) enables it; refresh runs through the running controller (ADR-017 single writer); results land as *proposed* record updates with change warnings, never as silent replacements or migrations (FR-06).

**Why:** `provider-catalogue` already settled this shape (opt-in snapshot refresh, `refresh-not-enabled` refusal, previous snapshot preserved on failure, ADR-035 no telemetry). Reusing the pattern keeps one mental model for "updating facts" and avoids a mandatory cloud lookup by construction.

**Alternatives considered:**

- *Background/scheduled refresh* — rejected: violates ADR-035/local-first operating rules and FR-06.

### D7. Seeds are first-party evidence records, not live-verified claims

**Decision:** Seed entries for §7.2 needs are shipped as reviewed records with canonical source URLs (official pricing/terms pages) and a `last_verified_at` review date. Where a limit cannot be evidenced at spec time, `known_limits` says "verify at implementation".

**Why:** The task forbids inventing limits and requires source URLs + review date per entry. The honest unit at spec time is "this is the canonical page a reviewer checked on this date", not a paraphrased number that will rot.

**Seed set (candidate paths from brief §7.2; verification at implementation):**

| §7.2 need | Seed candidate(s) | Cost-class intent | Source to verify |
|---|---|---|---|
| Development and design | DevWeft local stack; reviewed free inference (existing routing) | `local/open-source` + existing eligibility | DevWeft docs; provider terms per existing overlay |
| Source control | Local Git; GitHub Free | `local/open-source`; `free tier` | https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features (verify at implementation) |
| Frontend hosting | Cloudflare Pages Free | `free tier` | https://www.cloudflare.com/plans/ (verify at implementation) |
| Auth and data | Local server + SQLite; Supabase Free | `local/open-source`; `free tier` | https://supabase.com/pricing (verify at implementation) |
| Backup | Local encrypted export; Google Drive free storage | `local/open-source`; `free tier` | https://one.google.com/about/plans (verify at implementation) |
| Tests | Local Playwright/unit tests; reviewed free CI | `local/open-source`; `free tier` | CI provider pricing page (verify at implementation) |
| Mobile access | Installable PWA | `local/open-source` (no store fee) | Brief §7.2; no store needed for web distribution |
| Operations | Local logs/health checks; optional free monitoring | `local/open-source`; `free tier` | Monitoring provider pricing page (verify at implementation) |

### D8. Staleness is conservative by default

**Decision:** A record whose `last_verified_at` is older than the project's review horizon, or whose trial `expires_at` has passed, loses automated trust: it stays visible with its age/gap, is excluded from preflight allow, and a manual/local alternative is offered.

**Why:** QA-11 requires exactly this for stale/unknown/expired-trial records. The review-horizon value itself is a config/implementation detail (ADR-031), deliberately not fixed in the spec.

**Alternatives considered:**

- *Hard-coded staleness window in the spec* — rejected: freshness policy is project config, not contract; the spec fixes the *conservative behaviour*, not the number.

## Risks / Trade-offs

- [Seed URLs rot or plans change before implementation] → Records carry source URLs + review dates and degrade to "stale/verify" instead of silently wrong; refresh warnings (FR-06) surface changes.
- [Users read estimates as guarantees] → Estimates must carry assumptions + confidence and be labelled forecasts (FR-03); unknown price shows no number at all.
- [Preflight too weak: a "free tier" still bills past limits via overage] → `paid-fallback-possible` is an explicit block condition under free-only; provider-side limit guidance is a display concern at implementation time.
- [Catalogue becomes a second stale copy of the web] → Opt-in refresh + conservative staleness + change warnings; no mandatory lookup (ADR-035).
- [Overlap with `provider-catalogue` refresh mechanics] → Shared *pattern*, separate capability with its own records and failure states; implementation must not merge tables (see D1).

## Migration Plan

Not applicable: spec-only change. When implementation opens its own change (after Web UI/TUI acceptance), it will create the new capability's main spec by archiving this delta, add storage behind the Store port (ADR-017, migration strategy decided there), and ship the §7.2 seeds with freshly verified source URLs and review dates. Rollback before implementation is simply abandoning the change folder.

## Platform differences

Resource facts (limits, regions, card requirements) are provider-side and platform-neutral; Linux/macOS/Windows differences belong to the future implementation (e.g. whether a local alternative such as a container runtime exists on the host) and must be handled there per ADR-023. Nothing in this spec's behaviour differs by OS.

## Open Questions

- What is the default staleness/review horizon, and is it per-category? — Deferrable: implementation config (ADR-031); the spec fixes only the conservative behaviour when stale.
- Does the future implementation expose resources via CLI, API, or both? — Deferrable: follow `provider-catalogue` precedent (controller-mediated reads) unless the UI change decides otherwise; spec behaviour is identical either way.
- Exact seed source URLs and limits — Deferrable to implementation verification, as the task requires ("verify at implementation").
