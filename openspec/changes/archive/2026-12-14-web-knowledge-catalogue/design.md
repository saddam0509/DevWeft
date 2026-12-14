# Design

## Context

See proposal.md. Constraints: the shell renders area tabs from
`AREAS`/`SECTION_IDS` (15 pinned sections, `sections-live.test.ts`);
views are JSX-free `.ts` modules (server-render testable) with logic in
pure model modules and containers in `main.tsx`/`*-hub.tsx`; the server
stays the authority for every mutation (local scope + human-principal
gate, ADR-017/018/024); unknown price = paid (ADR-021).

## Goals / Non-Goals

**Goals:** three working surfaces (knowledge search, skill registry,
model catalogue) over existing endpoints, with explicit empty/error
states and a state-gated command matrix; reusable pure models + render
tests in the repo's established pattern.

**Non-Goals:** no server/endpoint change; no new dependency; no session
or scope change; no editing of shared contracts/status files.

## Decisions

1. **API access in `api.ts`** — new same-origin helpers
   (`searchKnowledge`, `listSkillRegistry`, `getSkillDetail`,
   `postSkillRegistryCommand`, `listSkillPaths`, `getCatalogueStatus`,
   `listCatalogueModels`, `refreshCatalogue`, `postOverlayEntry`) built
   on the existing `getJson`/`sendJson` pair, so envelope failures and
   verbatim `serverMessage` refusals behave exactly like the other
   surfaces. Overlay GET reuses `getOverlayEntries`/`listOverlay`
   (same `/v1/overlay` route, different projections).
2. **Pure models beside each view** (`knowledge-search.ts`,
   `skill-registry.ts`, `models-catalogue.ts`): row building, the
   command matrix, overlay-form validation, filters and confirm copy.
   Views (`knowledge-search-view.ts`, `skill-registry-view.ts`,
   `models-view.ts`) are JSX-free `createElement` functions like
   `plugins-view.ts`; containers own state/fetches in `main.tsx`.
3. **Skill registry command matrix** (from `skills/registry.ts` +
   serve handler): every entry offers `verify`; non-revoked offers
   `revoke`; `rollback` only when another approved non-revoked digest of
   the same name exists (target picked by a select of candidate digests);
   `activate` only for the active entry (needs task/checkout — offered
   as a small form, since the API requires them). `promote` /
   `approve-promote` bind to intake ids from the intake list (approved
   intakes offer Promote; review/blocked offer Approve + promote).
   `mark-path-verified` binds to each paths row. Every command goes
   through an inline confirm explaining its effect, single-flight
   guarded like `sendPluginDecisionOnce`.
4. **Knowledge search states**: blank query → guidance (no request);
   no results → "no matches"; 501/503/`knowledge-unavailable` →
   "no index yet" with next action (`devweft knowledge` sync/rebuild
   hint — no build route exists); other failures → error panel with
   retry. Highlighting splits the snippet on the query (case-insensitive)
   and renders `<mark>` via React text children only (inert).
   Keyboard: Enter in the query box searches; ArrowUp/Down move a
   selected-result index (pure helper, tested).
5. **Price class & eligibility** mirror `models/index.ts` `priceClass`/
   `eligible`: free only when both costs are stated and zero or access
   is `local`; unknown renders as "paid (unknown price)" per ADR-021.
   Eligibility is computed client-side for the worker role under
   free-only spend with minContext 0, listing every applicable reason;
   the view labels this as the catalogue check, and the server remains
   authoritative for role assignment. Tool support reads `tool_call`
   (bool → yes/no/unknown). Evidence age = snapshot age from
   `snapshotAt` (relative time + tooltip); overlay source/verified-by
   shown when an overlay row matches.
6. **Overlay form validation** mirrors `validateOverlayEntry` codes
   (provider/model non-empty, access in the authorised set, toolCall
   boolean, cost finite ≥ 0, limit.context positive integer, evidence
   non-empty) and surfaces them inline per field before any POST;
   confirmation is an explicit "I reviewed this evidence" checkbox
   sending `{ entry, confirmation: { reviewedBy: 'owner',
   acknowledged: true, evidence } }` exactly like the CLI.
7. **Tabs** (architect decision 2026-12-14, session `architect`): new
   SectionIds — `knowledge` first in the Knowledge area (landing tab;
   sections now `['knowledge','skills','plugins','recipes']`) and
   `models` between `providers` and `vault` in Providers (parallel
   R-N02 adds `accounts`; the architect merges the final order).
   Existing section ids/links unchanged. The worker must NOT touch
   navigation rendering (`nav.ts`, `shell.tsx` tab bar) — R-N07 rebuilds
   it; this change only adds ids/labels/areas and the pinned-count test
   update (15 → 17).

## Risks / Trade-offs

- [Client-side eligibility drifts from server `eligible()`] → mirror
  only the pure rules, label them, keep filters conservative (unknown
  price never counts as free).
- [Rollback/activate need extra inputs] → small inline selects/forms;
  disabled until the required input is present; server refusal text
  shown verbatim on failure.
- [No knowledge build route] → "no index yet" state names the CLI next
  action instead of inventing a button that cannot work.

## Migration Plan

Additive UI only; rollback = revert the change's files. No data or
endpoint migration.
