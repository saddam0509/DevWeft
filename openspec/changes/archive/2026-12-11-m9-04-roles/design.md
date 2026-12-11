# Design: M9-04 Roles designer backend (GitHub #86)

Traceability: PRD DW-011, DW-007, DW-008, DW-023; ADR-041 decision 6,
ADR-021, ADR-031, ADR-017, ADR-018, ADR-020 as amended by ADR-038.
Ports: `config` (schema/resolve/write), `models` (`eligible()`,
`priceClass()`), `ranking` (`rank()`), `leadership`
(`reconcileLeadership`, `successorOrder` seam), loopback API
(`createApiServer` seams), `cli/serve.ts` scheduler/dispatcher.

## Problem

UX-API-CONTRACTS.md fixes `RoleId`, `RoleAssignment`, `RolesConfig`
and `RolesPreview`. Nothing in the backend reads or writes them:
config has no object-valued key, the dispatcher resolves the launch
candidate from the lease owner, leadership succession ranks the
whole candidate pool, and a role with no eligible member has no
named blocking signal. This change adds the pure roles logic, the
config key, the API routes and the CLI command, and wires two roles
(coder → dispatcher, architect → leadership) without changing the
default behaviour when `roles` is unset.

## Decisions

### D1. `roles` is a new object-valued config key

`KEY_SPECS` gains `{ key: 'roles', kind: 'roles', default:
defaultRolesConfig(), trust: { kind: 'roles-tighten' } }` with a new
`'roles'` kind and a new `TrustDirection` variant. `ConfigValue`
gains `RolesConfig`. `validate.ts` validates the object through the
roles module's validator (version 1, known role ids, unique roles,
`provider/model` chain entries, finite non-negative `budgetCeiling`
or `null`, boolean rule flags, strict shapes). The published JSON
schema document gains a `roles` property.

### D2. Pure preview: chain rules compose outside `eligible()`

`previewRoles(config, candidates, quota)` in the new `roles`
module:

- `quota` is an opaque caller-supplied eligibility context (role,
  policy, project, clock) — the pure function never reads a clock,
  a file or the network. The signature's third argument is that
  context; callers build it from config + store state exactly as
  the scheduler does today.
- For each assignment (in the fixed contract role order, filling
  omitted roles with the default assignment), evaluate every chain
  member: `eligible()` with the role-mapped eligibility role
  (`architect`→architect, `coder`→worker, `reviewer`→reviewer,
  `planner`/`tester`/`docs`→worker), then apply role rules as
  additional reasons appended after `eligible()`'s canonical
  reasons: `freeOnly` → a non-free price class adds `spend-paid`
  (paid) or `spend-unknown` (unknown); `budgetCeiling` → a priced
  candidate whose `input + output` exceeds the ceiling adds
  `over-budget-ceiling`, unknown price adds `price-unknown`;
  `requireToolCalls` → `entry.tool_call !== true` adds
  `no-tool-calls` (unless already present). Rule reasons are new
  strings in the roles module, never new `eligible()` reasons —
  the provider-eligibility spec's closed-set requirement stands.
- The first chain member with zero reasons is `active`; if none,
  `active` is null and every member is reported in `fallbacks`
  with its reasons. An empty chain falls back to the ranked
  default: `rank()` over the candidates eligible under the same
  context (role rules do not apply to the default path).
- `reason` names the outcome: `chain-primary`, `chain-fallback`,
  `ranked-default`, `ranked-default-none`, `chain-blocked`,
  `disabled`. Disabled assignments report `active: null`,
  `reason: 'disabled'` and no fallbacks.

### D3. Tighten-only for `roles`

A project `roles` value widens the user value when, for any role:
the project chain contains a key the user chain does not, or the
rules are looser (`freeOnly` true→false, `budgetCeiling`
null→number or higher, `requireToolCalls` true→false), or a role
the user disabled is enabled by the project. Widening is ignored
and reported through the existing `WideningReport` path; approved
widenings take effect. `wideningHash` serialises object values
as-is (arrays keep their sorted-unique handling).

### D4. Wiring: coder selection, architect chain, reviewer recorded

- **Dispatcher (coder).** `createServeDispatcher` gains an
  optional `roles` option (a function returning the effective
  `RolesConfig`). At launch, when the coder assignment is enabled
  with a non-empty chain, the preview's coder `active` candidate
  (resolved against the dispatch-time candidate list) is launched
  instead of the lease-owner candidate; the lease owner is
  unchanged (fencing identical). When the chain has no eligible
  member the launch is refused with reason `no-eligible-candidate`
  naming the role. Empty chain ⇒ today's resolution, untouched.
- **Leadership (architect).** `buildController`'s leadership
  `candidates` accessor filters the architect pool to the
  architect chain members when the architect assignment is enabled
  with a non-empty chain; `successorOrder` and fencing are
  unchanged. Empty chain ⇒ today's pool, untouched.
- **Reviewer.** Preview-only today: computed and exposed via
  `GET /v1/roles/preview`; no review-path change.

### D5. API and CLI

- Routes: `GET /v1/roles` (read), `PUT /v1/roles` (local),
  `GET /v1/roles/preview` (read), served from an injected
  `RolesSeam` (absent ⇒ 501, like quota/device). PUT delegates to
  the serve handler, which gates on the human principal
  (`requireHumanPrincipal`), validates the body, writes through
  `setConfigValue`, and answers the validated config; invalid
  bodies answer the `bad-request` envelope naming the issue.
  GET answers the effective user-level `roles` value (the level
  serve loads); preview computes over serve's live candidates.
- CLI `devweft roles show [--json]`, `roles set <role> <model…>
  [--free-only] [--budget n] [--tools]`, `roles enable|disable
  <role>`, `roles preview`: loopback client only (direct
  `LoopbackClient` for `request()` verbs, which
  `LoopbackClient.connect` provides), never `openStore`.
  `set`/`enable`/`disable` first GET, mutate the assignment list,
  then PUT the whole config.

### D6. Blocking event (once per change)

Two events, each once per blocked state (M8-05):

- The controller's existing scheduler event fires against the
  chain-filtered pool the handler hands to `createController`, so a
  blocked coder chain blocks leasing exactly like any other
  no-eligible state; its payload (`reasons`, `candidateCount`)
  predates roles and names no role.
- Serve's tick wrapper (`ServeHandler.tick` → `recordRoleBlocking`)
  appends the role-naming `no-eligible-candidate` event with
  payload `{ reasons, candidateCount, role: 'coder' }` for each
  stored task awaiting a lease (`ready`/`retryable`) while the
  coder preview is `chain-blocked`, deduped by a serve-side
  signature (`reasons#coder#candidateCount`, cleared when the
  chain stops blocking). Reading the store tasks directly (rather
  than the tick's `noEligible` list) keeps the event correct when
  an M6-01 capacity withhold keeps a task out of leasing evaluation
  — the chain is still blocked. All of this lives in `cli/serve.ts`
  (an allowed file); `controller/**` is not edited, so the existing
  controller event keeps its pre-roles payload unchanged.

## Security invariants (tested)

- Role rules only ever remove eligibility; a chain member that
  fails `eligible()` is never active, whatever the rules say.
- A project file cannot widen `roles` without the approval
  binding; an unknown role id, duplicate role, malformed chain
  entry or negative ceiling fails validation before any write.
- PUT /v1/roles without the local human principal is refused and
  changes nothing; the CLI never opens the store.
- Default config (no `roles` key) behaves byte-identically to
  today: existing tests stay green (D2 ranked-default path).

## Platform notes

- All platforms: pure logic + loopback HTTP; no platform-specific
  behaviour. No new dependency; Node built-ins only.

## Open questions: none

Budget-ceiling units: catalogue cost fields carry no documented
unit in this repo, so the ceiling compares `input + output`
against the configured number and the spec records that
composition explicitly (provider-eligibility delta). Unknown
price under a ceiling is ineligible (`price-unknown`) — unknown
price is never treated as free (ADR-021).

## Architect review (2026-12-11)

First report failed `tsc` (an undeclared `RolesSeam`, partial `RoleRules` fixtures, a non-generic fake client) and lint; corrected by the worker. Reran: `tsc` 0; lint 0; `openspec validate --strict` valid; full suite 1661 pass / 0 fail apart from the known load-sensitive runbook test (passes standalone; fixed by M9-07). Real run: `roles preview` names the active model per role with reasons (a coder chain `paid/unknown-model, local/fake-runner` falls back with `not-listed`). A live dispatch run was blocked by the host-load cap at load average 9–14 on both this branch and in default mode, so dispatch is proven by the deterministic serve tests instead: coder chain primary launches; blocked chain refuses with one role-naming event; empty chain unchanged; architect chain bounds leadership; PUT /v1/roles is human-gated.
