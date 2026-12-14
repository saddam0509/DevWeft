# Proposal

## Why

DevWeft's model catalogue governs inference cost, but learners and professionals also need honest, reviewed facts about hosting, databases, storage, CI, design tools and APIs before DevWeft suggests or uses them. Without a catalogue for project resources, cost claims are invented or stale, trials are mistaken for permanent free tiers, and external provisioning can happen under uncertain terms. This change specifies that catalogue now (spec only); implementation follows after Web UI and TUI acceptance.

## What Changes

- Add a reviewed **free resource catalogue** for project resources (hosting, databases, storage, CI, design tools, source control, optional APIs): cost classes, record fields, cost estimates, preflight, alternatives, and opt-in refresh (brief §7, FR-01..FR-06).
- Cost classes: `local/open-source`, `free tier`, `trial/credits`, `already-owned subscription`, `metered/paid`, `unknown`, `unavailable`. Trials and unknown prices are never shown as permanently free.
- Preflight: no DevWeft-initiated provisioning or usage when cost/terms are uncertain, approval is missing, quota is exhausted, or a paid fallback is possible under free-only.
- Manual/local alternatives always shown; exhaustion pauses only affected work; no account cycling or terms evasion.
- First-party seed entries for the §7.2 apartment plan, each with source URLs and a review date; unknown limits marked "verify at implementation", never invented.

## Capabilities

### New Capabilities

- `free-resource-catalogue`: reviewed evidence layer for project resources — cost classification, resource records, cost estimates, provisioning preflight, alternatives on exhaustion, and opt-in refresh. Distinct from `provider-catalogue` (models.dev snapshot for inference) and `provider-eligibility` (`eligible()` for models); see design.md for why a new capability is needed.

### Modified Capabilities

- None. `provider-eligibility`, `provider-catalogue` and `specialist-integrations` keep their existing requirements; this change adds a sibling capability that reuses their principles (unknown = paid, reviewed overlay evidence, declared origins) without rewriting them.

## Impact

- Spec only in this task: `openspec/changes/free-resource-catalogue/**`. No product code, no dependency, no API change yet.
- Future implementation (later change, after UI acceptance) would add a resource catalogue module reached through the running controller, reusing the Store port (ADR-017) and reviewed-evidence pattern; exact modules are listed in tasks.md as deferred implementation tasks.
- No breaking changes. Existing model catalogue and eligibility behaviour is unchanged.

## Traceability

- PRD: DW-005, DW-012, DW-023, DW-024.
- ADRs: ADR-021 (unknown price = paid), ADR-031 (config), ADR-035 (no telemetry).
- Source requirements: `docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md` §7 (FR-01..FR-06, resource record fields, §7.2 apartment example) and QA-11, QA-12.
- Plan: `docs/planning/LEARNING-EXPANSION-PLAN.md` §3 row R-P04; `docs/planning/MASTER-PROGRAMME.md` row R-P04.
- GitHub issue: none yet.
- EXECUTION.md scenarios affected: none directly (spec only); future implementation must cite the affected scenarios when it opens its own change.

## Out of scope

- Any product code, UI, CLI command or API endpoint (implementation comes later, after Web UI and TUI acceptance).
- Actual account creation, provisioning, deployment or publishing (§7.2 is an illustrative plan, not a deployment).
- Verifying live prices/limits today: seed entries record source URLs and review dates, and unknown limits are marked "verify at implementation".
- Changing `provider-catalogue`, `provider-eligibility` or `specialist-integrations` requirements.
- Telemetry, mandatory cloud lookup, or silent migration of data/accounts.

## Owner approval required

None for this spec. No new dependency, spend, install, ADR change or GitHub setting is introduced. A future implementation change that adds a dependency or performs external provisioning would need its own approval record.
