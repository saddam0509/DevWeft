# Design: Provider catalogue, model eligibility and accounts

## Overview
This design specifies the three capabilities `provider-catalogue`, `provider-eligibility` and `provider-accounts`. Behaviour is data-driven from the three-layer catalogue and account state; eligibility is a pure, deterministic contract the scheduler calls before assigning a model to a task. No eligibility decision makes network or model calls.

## Ownership (no duplication)
| Capability | Owns |
|---|---|
| `provider-eligibility` | `eligible()` and the closed `Reason` set (canonical order), price classes, spend policy, the consent rule, allow/deny, `recoveryCandidates()`. States that budget amounts / per-task cost ceilings are enforced outside `eligible()` by the scheduler. Other capabilities reference reasons; they do not restate them. |
| `provider-catalogue` | Three layers, `catalogue_snapshot` and `overlay` tables, opt-in refresh, catalogue CLI/API, catalogue failure states. |
| `provider-accounts` | `accounts` and `limit_pauses` tables, native sign-in, limit-pause storage/reset, no same-provider failover/pooling/warm-up, gateway, human-only permissions, project-settings storage shape. |

## Eligibility contract (`provider-eligibility`, ADR-021)
```
eligible(candidate, ctx) -> { eligible: boolean, reasons: Reason[] }   // eligible iff reasons is empty
recoveryCandidates(failed, candidates, ctx) = eligible candidates with provider !== failed.provider
```
- `candidate` = `{ provider, model, entry, listed, overlay: { access, trainsOnPrompts }, account: { id, signedIn, pausedUntil } }` — `pausedUntil` reaches the contract from `limit_pauses` (stored once, see below).
- `ctx` = `{ role: 'architect'|'worker'|'reviewer', minContext, requireReasoning, now, policy: { spend: 'free-only'|'budget', approvedUnknown: Set<string> }, project: { id, trainingConsent: boolean, allow?: string[], deny?: string[] } }`
- **Canonical order** (declared order, always returned in this order so repeated calls are identical):
  `access-unverified, not-listed, spend-paid, spend-unknown, price-unknown-unapproved, no-tool-calls, context-too-small, no-reasoning, training-consent-missing, signed-out, limit-paused, denied, not-allowed`

### Reason conditions
| Reason | Condition |
|---|---|
| `access-unverified` | overlay.access not in {local, api-key, free-tier, subscription-cli}, missing, or `web-session` |
| `not-listed` | `candidate.listed` is false |
| `spend-paid` | priceClass = `paid` and spend = `free-only` |
| `spend-unknown` | priceClass = `unknown` and spend = `free-only` |
| `price-unknown-unapproved` | priceClass = `unknown`, spend = `budget`, key not in `approvedUnknown` |
| `no-tool-calls` | role = `worker` and `entry.tool_call !== true` |
| `context-too-small` | `(entry.limit?.context ?? 0) < minContext` |
| `no-reasoning` | `ctx.requireReasoning` and `entry.reasoning !== true` |
| `training-consent-missing` | mayTrain and project has not consented (mayTrain = `overlay.trainsOnPrompts === true`, or access `free-tier` with no statement) |
| `signed-out` | `account.signedIn` is false |
| `limit-paused` | `account.pausedUntil > ctx.now` |
| `denied` | key in `project.deny` |
| `not-allowed` | `project.allow` non-empty and key not in it (deny wins; when a key is in both, only `denied` appears) |

### Price classes
```
priceClass(entry, access):
  access === 'local'                        -> 'free'
  cost missing or input/output not numbers  -> 'unknown'   (missing/partial is never free)
  cost.input === 0 && cost.output === 0     -> 'free'
  otherwise                                 -> 'paid'
```
Under `budget`, a paid model gets no spend reason; only unknown-price models need approval. Budget amounts and per-task cost ceilings have no fields in `ctx` and are enforced by the scheduler outside `eligible()` (change `task-lifecycle-controller`).

### Explicit approval before upstream verification (ADR-021)
No new contract field: a model becomes explicitly approved by a **human-reviewed local overlay entry** (an authorised access class) recorded before upstream verification. `access-unverified` disappears only then; every other check still applies.

## Data model (columns and keys)
`pausedUntil` is stored once, in `limit_pauses`, and joined into the candidate at call time; it is not duplicated in `accounts`.

| Table | Columns | Keys / indexes |
|---|---|---|
| `catalogue_snapshot` | `provider` text, `model` text, `entry` JSON (cost, limit, modalities, tool_call, reasoning, …), `snapshot_at` timestamp | PK (`provider`, `model`); index on `snapshot_at` |
| `overlay` | `provider` text, `model` text NULL (provider-wide when NULL), `access` text, `trains_on_prompts` boolean NULL, `tos_summary` text, `tos_source` text, `last_verified` date, `source` text (`upstream`/`local`), `verified_by` text | PK (`provider`, `model`); unique partial index on provider where model IS NULL; `source` distinguishes reviewed-local approvals |
| `accounts` | `id` text, `provider` text, `signed_in` boolean, `signed_in_at` timestamp NULL | PK `id`; index on `provider`. **No `pausedUntil`, no credentials.** |
| `limit_pauses` | `account_id` text, `paused_until` timestamp, `reset_source` text | PK `account_id`; FK → `accounts.id` |
| `project_settings` | `project_id` text (PK), `spend_policy` text (`free-only`/`budget`), `approved_unknown` JSON array of `provider/model` keys, `training_consent` boolean, `allow_list` JSON array, `deny_list` JSON array | PK `project_id` |

## Catalogue layer (`provider-catalogue`, ADR-021)
Three read-only layers: (a) bundled models.dev snapshot (MIT, attributed), refresh **opt-in** only (ADR-035); (b) live listing — only listed models can be chosen; (c) reviewed DevWeft overlay (upstream entries change only by reviewed PR; local entries are human-reviewed before upstream verification). Until overlay entries are verified, only local and explicitly approved models are eligible.

Failure behaviour: `catalogue_missing` (404) only when no snapshot exists at all. On refresh failure the previous snapshot keeps being served and the catalogue response carries `refresh_failure` in a status field (HTTP 200), never a 500 that drops the catalogue.

## Accounts (`provider-accounts`, ADR-021, ADR-015)
Native sign-in only (Ordewell runner accounts); identity reference and sign-in state only. Limits read only from official stores or documented endpoints; no probing calls. Paused accounts wait for reset; recovery never falls over to another account of the same provider, and there is no subscription pooling or warm-up. Human-only edits to spend policy, consent, allow/deny and approvals; project files may only tighten (ADR-031).

## Gateway (`provider-accounts`, ADR-015)
Default: none. When enabled, the gateway sits behind the `Gateway` port; Magpie is the first adapter, restricted to API-key and local providers. The controller owns eligibility, spend policy and task-level failover regardless of gateway presence.

## Open questions (conflicts / design uncertainties)
1. **Keychain access method** — ADR-021 leaves the OS keychain implementation open (macOS Keychain, Windows Credential Manager/DPAPI, Linux Secret Service); a helper process or OS tooling may be needed. Owner decision required at M1.
2. **Real overlay entries and provider terms** — Until entries are verified against provider terms, only local and explicitly approved (human-reviewed local overlay) models are eligible. Recurring reviewable task.
3. **Windows/macOS test coverage** — the eligibility gate evidence used real models.dev entries with stubbed accounts and no keychain at all (it is a pure-function gate with no secrets); Windows/macOS coverage of accounts and keychain requires separate tooling at M1.
4. **Budget amounts and per-task cost ceilings** — enforced outside `eligible()` by the scheduler (`task-lifecycle-controller`); alignment needed on how amounts/ceilings map to the spend policy flag and `approvedUnknown`. Recorded as an open question for that change.
5. **Merit ranking (DW-008)** — runs only on the eligible set; its specification is a later change, not `task-lifecycle-controller`.

These open questions are recorded so they can be resolved in a later M1 change or a new ADR if needed.

## References
- ADR-015 — Provider gateway: optional, replaceable, API-key/local only
- ADR-021 — Provider catalogue, model eligibility and account policy
- ADR-031 — Configuration: JSON with schema; project files may only tighten
- ADR-035 — No telemetry; opt-in catalogue refresh
- PRD: DW-005, DW-006, DW-007, DW-008, DW-011, DW-023
- EXECUTION.md scenarios: 1, 2, 4, 5 (see proposal Traceability for how each is supported)
