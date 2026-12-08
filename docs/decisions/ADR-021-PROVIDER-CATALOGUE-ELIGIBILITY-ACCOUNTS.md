# ADR-021 — Provider catalogue, model eligibility and account policy

Date: 2026-12-08 | Status: **Accepted** (resolves the remainder of DW-ADR-010; keychain access method open) | Decision owner: DevWeft product owner.

## Context

DW-005 requires a free/paid/local provider catalogue with guided setup; DW-006 explicit, isolated, policy-compliant use of multiple authorised accounts with no rate-limit evasion; DW-007/008 user-defined or automatic eligible models; VISION requires no unexpected paid usage and support for students without paid subscriptions. ADR-015 already rules out subscription pooling, same-provider account failover and warm-up, and makes the controller own eligibility and no-spend policy. SKILLS-AND-SECURITY.md requires an OS keychain or equivalent for secrets and no unapproved data transfer.

## Evidence

- models.dev (`https://models.dev/api.json`, MIT; fetched 2026-12-08, 6.9 MB, SHA-256 prefix `161223bdbefbc997`): 329 providers, 10,012 models; per model `tool_call`, `reasoning`, `limit`, `cost`, `modalities`, `open_weights`; 506 zero-price and 428 unpriced models. No terms-of-service, free-tier, access-class, rate-limit or training-use data.
- Ordewell (pinned, ADR-014): bundled trimmed models.dev snapshot with at most one daily background GET carrying no user data, switch-off variable (`ModelDetails.ts`); live provider `/models` listing decides which models exist; runner accounts are named sign-in folders run as separate runners with the agent's own login (its ADR-0082); per-runner model allowlists shape planning (its ADR-0003); usage limits read read-only from official stores (`AccountLimitMonitor`, `LimitPauses`, its ADR-0051); held secrets redacted from all runner output (its ADR-0061). API keys are stored in `~/.ordewell/.env`, an owner-only plaintext file.
- On the test machine `libsecret` is installed but `secret-tool` is not.
- [Eligibility gate](../research/evidence/eligibility_gate.mjs), 2026-12-08, Node v24.21.0, no network or dependencies, real models.dev entries picked by property: 23/23 checks (price classes and free-only/budget policies, unpriced approval, local-as-free, worker tool calls, architect reasoning, context, live listing, missing overlay and web-session access, training consent, limit pause and expiry, signed-out, deny/allow lists, recovery skipping same-provider accounts, determinism); 9/9 mutants killed.
- Upper bound with every provider treated as verified API-key: 444 free-only worker-ready models (tool calls, ≥32k context), 433 with ≥128k; 8,878 under a budget policy excluding unpriced models.
- Finding: the first zero-price tool model found was `lynkr/lynkr-auto`, a router entry. A zero listed price does not establish a usable free tier.

## Alternatives

A. **Three-layer catalogue (models.dev snapshot + live listing + reviewed DevWeft overlay), one deterministic eligibility filter, accounts via native sign-in. Chosen.**
B. models.dev alone. Rejected: no access class, terms or training data; zero price is not proof of a free tier.
C. OmniRoute catalogue at runtime. Rejected (ADR-015); used only as verified seed data with attribution.
D. Model-scored or LLM-judged eligibility. Rejected: non-deterministic and costs model calls; merit scoring (DW-008) runs only on the filtered set.
E. Store API keys like Ordewell (plaintext owner-only file). Rejected as default; fallback only, with a visible warning.

## Decision

1. **Catalogue.** Three read-only layers: (a) models.dev snapshot bundled with each release (MIT, attributed) for capabilities and prices; daily refresh **off by default**, user opt-in; (b) live model lists from each provider or native agent — only listed models can be chosen; (c) a **DevWeft overlay** in the repository, changed only by reviewed pull request: access class per provider (`local`, `api-key`, `free-tier`, `subscription-cli`), terms-of-service summary with source URL and last-verified date, training-use statement. OmniRoute's catalogue may seed the overlay only after independent verification, with attribution.
2. **Eligibility.** One deterministic controller function; a model is eligible for a task only if all hold: authorised access class (never web sessions or cookies); spend policy allows its price class, with **missing or partial prices treated as paid-unknown** (excluded under free-only, needs explicit approval under a budget); capability fits the role (workers need tool calls; context minimum; reasoning where required); providers that may train on prompts (free tiers without a statement count as may-train) need **explicit per-project consent**, asked once at project setup; account signed in and not limit-paused; project allow/deny lists (deny wins). Merit scoring (DW-008) ranks only eligible models.
3. **Accounts.** Subscription access only through native agent sign-in run as Ordewell runner accounts; DevWeft never handles those credentials. Account selection is explicit per project. A limit-paused account's tasks wait for the reset; task-level recovery may move work to another **provider or model**, never automatically to another account of the same provider. Limits are read only from official stores or documented endpoints; no probing model calls.
4. **Credentials.** API keys in the OS keychain (macOS Keychain, Windows Credential Manager/DPAPI, Linux Secret Service); fallback owner-only file with a visible warning. Keys reach agent processes only through their spawn environment and are redacted from output (Ordewell ADR-0061). No credentials in the store, Git, prompts or logs.

## Consequences

- Until overlay entries are verified, no provider is eligible except local models and explicitly approved ones; overlay maintenance becomes a recurring, reviewable task.
- Students get free-tier routing only after consenting per project to possible training use.
- Open: keychain access method without a native addon in the SEA (OS tools or a helper process); test on Linux needs `libsecret-tools` (admin install) and separately on Windows and macOS.
- Not verified: real overlay entries and provider terms, live listings and limit readers against real accounts, merit scoring.

## Reversal

Eligibility is a single pure function over catalogue, overlay, listing and account state; rules or layers can change without touching the scheduler, store or protocol. Credential storage sits behind a secrets port with keychain and file implementations.
