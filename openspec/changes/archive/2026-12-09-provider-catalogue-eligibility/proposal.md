# Proposal: Provider catalogue, model eligibility and accounts

## Change name
`provider-catalogue-eligibility`

## Summary
This change specifies the **Provider Catalogue, Model Eligibility and Accounts** capability group for DevWeft (M0: documentation only; implementation is a later M1 change):

- **`provider-catalogue`** — the three-layer catalogue (models.dev snapshot, live listing, reviewed DevWeft overlay), the `catalogue_snapshot` and `overlay` tables, opt-in refresh, catalogue CLI/API, and catalogue failure states (`catalogue_missing`, `refresh_failure`) (ADR-021; DW-005).
- **`provider-eligibility`** — the pure deterministic `eligible(candidate, ctx)` contract with its closed `Reason` set (canonical order), price classes (`free`/`paid`/`unknown`; missing/partial = unknown, never free; local = free), spend policies (`free-only`/`budget`) and unknown-price approval, per-project training consent (asked once at project setup; free tiers without a statement count as may-train), allow/deny rules (deny wins), and `recoveryCandidates(failed, candidates, ctx)` (ADR-021; DW-006, DW-007, DW-008, DW-023).
- **`provider-accounts`** — the `accounts` and `limit_pauses` tables (identity reference and sign-in state only, never credentials), native sign-in, limit-pause storage and reset, human-only permission changes, and the optional gateway contract (default none; Magpie first adapter, API-key/local only) (ADR-015, ADR-021; DW-006, DW-011).

This change only states that the scheduler calls `eligible()` and `recoveryCandidates()`.

## Traceability

| Category | References |
|---|---|
| **PRD requirements** | DW-005 (free/paid/local catalogue with guided setup), DW-006 (multiple authorised accounts, explicit selection, secure isolation, no rate-limit evasion), DW-007 (dynamic single/multiple architects; user-defined or automatic eligible models; free-only/single-model operation), DW-008 (merit-based assignment — runs on the eligible set only), DW-011 (OpenCode and gateway fallback), DW-023 (cost and privacy: no unexpected spend; free-only/no-spend policy; no private source transfer to unapproved providers) |
| **ADRs** | ADR-015 (optional gateway, Magpie first adapter, API-key/local only, no subscription pooling or warm-up), ADR-021 (provider catalogue, eligibility, accounts, three-layer catalogue, deterministic filter, native sign-in, keychain, overlay review), ADR-031 (configuration: JSON with schema, project files tighten-only), ADR-035 (no telemetry; opt-in catalogue refresh) |
| **GitHub issue** | none yet |
| **EXECUTION.md scenarios** | 1 — *Architect assigns distinct eligible providers/models, two workers commit.* This change supplies the deterministic per-role `eligible()` filter (distinct providers/models pass independently) and `recoveryCandidates()` across providers, so the architect can plan onto different providers. 2 — *Architect quota exhaustion, ready tasks still finish.* `limit-paused`/`signed-out` reasons and cross-provider `recoveryCandidates()` let ready tasks continue on other providers while the paused account waits for reset. 4 — *Free-only single-model sequential with no paid calls.* The price-class and `free-only` rules exclude paid and unknown-price models and make local models free, so a single approved free model runs sequentially with zero paid calls. 5 — *Multiple projects share quotas and caps without leakage.* Per-project `project_settings` (spend policy, consent, allow/deny, approved-unknown) and account-scoped `limit_pauses` are isolated per project/account; quota reads come only from official stores. |

## Scope (in scope)

1. **Catalogue** (`provider-catalogue`): `catalogue_snapshot` (bundled models.dev snapshot per release, MIT attributed; refresh opt-in only), live model listing, reviewed `overlay` (access class, ToS summary + source URL + last-verified date, `trainsOnPrompts`); until upstream overlay entries are verified, only local models and human-reviewed locally-approved models are eligible. Catalogue CLI (`devweft provider list|show`, `devweft model list`) and loopback endpoints (`/api/catalogue`, `/api/overlay`, `/api/models`). Catalogue failure states: `catalogue_missing` (404, only when no snapshot exists) and `refresh_failure` (previous snapshot still served with a `refresh_failure` status field).
2. **Eligibility** (`provider-eligibility`): `eligible(candidate, ctx)` — pure, deterministic, canonical reason order, no I/O, no model calls; `eligible` true exactly when `reasons` is empty. Closed `Reason` set: `access-unverified | not-listed | spend-paid | spend-unknown | price-unknown-unapproved | no-tool-calls | context-too-small | no-reasoning | training-consent-missing | signed-out | limit-paused | denied | not-allowed`. Price classes and spend policy; training consent asked once at setup; deny wins over allow. `recoveryCandidates(failed, candidates, ctx)` returns eligible candidates on a different provider. Budget amounts and per-task cost ceilings are enforced outside `eligible()` by the scheduler (see Open questions).
3. **Accounts** (`provider-accounts`): `accounts` and `limit_pauses` tables; native sign-in via Ordewell runner accounts, identity reference and sign-in state only — never credentials. Limits read only from official stores/documentation, no probing calls. No same-provider account failover, no subscription pooling or warm-up.
4. **Gateway** (`provider-accounts`): optional, behind the `Gateway` port; default none; Magpie first adapter restricted to API-key/local providers.
5. **Permissions** (`provider-accounts`): human-only changes to spend policy, training consent, allow/deny lists and unknown-price approvals; project files may tighten but not widen (ADR-031).

## Out of scope
- Task states, leases and scheduling (change `task-lifecycle-controller`; this change only states the scheduler calls `eligible()` and `recoveryCandidates()`).
- Budget amounts and per-task cost ceilings (scheduler, `task-lifecycle-controller`; open question for alignment).
- Merit ranking specification (DW-008) — a later change; this change specifies only that ranking runs on the eligible set.
- Skill system, knowledge index, browser, checkout, sandbox, evidence store, logging, plugins (other changes).
- Real upstream overlay entries and provider-terms verification (recurring reviewable task per ADR-021).
- Keychain access method implementation (open per ADR-021).
- Web UI components (separate change).
- Implementation code (M1).

## Owner approvals required
- None for this M0 documentation change (no new dependency, no ADR change, no spend, no install, no GitHub settings).
- M1 implementation will need owner approval for keychain access method (ADR-021 open) and gateway binary inclusion.

## Capability paths
`provider-eligibility`, `provider-catalogue`, `provider-accounts`.
