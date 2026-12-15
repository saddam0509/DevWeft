# Proposal

## Why

Owner UF-07/UF-08 (signed 2026-12-15): there is no way to add, edit, delete or
disable a provider or an agent in DevWeft. The Providers hub today is read-only
(discovery + overlay + one test) and agents are only what local discovery
detects; any custom or OpenAI-compatible endpoint, and any custom CLI agent,
cannot be registered at all.

## What Changes

- New append-only store tables `providers` and `agents` (ADR-017 migration):
  governor-owned registries for provider endpoints (kind `known`/`custom`/
  `local`) and agent harnesses (kind `discovered`/`custom-cli`). No secret is
  ever stored in these tables; provider keys stay in the vault by reference.
  Existing `accounts.provider` strings, the catalogue/overlay tables and
  `allowedRunners` config keep their meanings — a new record only becomes
  routable when an eligible candidate references it (see
  `provider-eligibility` delta), so nothing routes on registration alone.
- Loopback API (new `/v1/providers…`, `/v1/agents…` routes beside the unchanged
  `/v1/providers/:id/test` and discovery routes): list, get, create, update,
  enable, disable, delete, and `POST /v1/providers/:id/test` extended to the
  new records. All under the existing admission (`local` scope for
  mutations; the human-principal gate below), the existing error
  envelope, and the same SSE invalidation the dashboard already uses.
  Provider enable/create/update/delete and agent create/update require a
  human principal (owner decisions, DW-022 — enable is the privileged
  direction; disable needs only `local`); discovered-agent enable/disable
  requires `local` scope only. Existing Origin/CSRF admission is unchanged
  and runs first.
- Behaviour:
  - Provider add: known-kind (endpoint pre-filled from the provider catalogue)
    or custom OpenAI-compatible (base URL required). Custom ids must not
    collide with catalogue ids (`409`). Custom-declared models are stored as
    unpriced evidence (always `unknown` price) until a human attests `0/0`
    through the existing reviewed-overlay write (`appendOverlayEntry`,
    audited) — free-only still excludes them before that; no paid call is
    ever made by registration. Connection test (existing route) makes the
    one minimal list-models call with the vault key by reference, under a
    strict outbound policy: HTTPS only (http only for `kind=local` loopback),
    DNS-resolved private/link-local/metadata/loopback refusal with IP
    pinning, no redirects, no environment fallback for custom ids — new probe
    code behind the existing seam (production today wires only the loopback
    probe, serve.ts:3249).
  - Provider delete is refused with `409 provider-in-use` while any account,
    vault key, overlay row or eligible-role reference names it, unless a
    reassignment to an enabled provider succeeds first. Reassignment moves
    tasks and routing only — vault keys are never reassigned between
    providers; the store move commits before the config (`allowedRunners`)
    rewrite, and a config failure is named in the response and audit event,
    not hidden behind an atomicity claim.
  - Disable takes immediate effect on the next scheduling pass (and is
    rechecked inside the lease transaction): the model's candidates are
    withheld from `eligible()`/`recoveryCandidates()` with the reason
    `provider-disabled` (a governor-level gate, not an account pause), and
    running tasks are not killed — new leases only. Tasks still running on a
    disabled provider are counted and shown in the Web UI and TUI.
    Re-enable (human-gated) restores ordinary eligibility evaluation. Every
    lifecycle change is audited (ids and field names only).
  - Keys are bound to their registered origin: changing `baseUrl` (including
    `known`→`custom`) unbinds the key and requires re-entry; a key is never
    sent to a host other than the one it was registered for.
  - Agents: discovered agents (OpenCode, Claude Code, Codex; the other two
    discovered kinds, Gemini CLI and Cursor Agent, follow the same rule if
    registered) can be disabled/enabled but not deleted (they are seeded from
    discovery, not owned); a custom CLI agent records an argv-array command
    template (never a shell string; `shell: false`, no PATH lookup —
    absolute owner-owned, not group/world-writable executable) and the
    existing sandbox level (L0–L2, no weaker than the configured floor) it
    may run at, under the sandbox environment allowlist with no vault or
    token variables. Disabling an agent withholds it from new leasing;
    deleting a custom agent in use by a live lease is refused.
- One shared view model, two thin renderings (UF-14): Web UI Providers hub
  and Agents section, TUI Providers/Agents panes and the plain CLI list are
  all driven by `GET /v1/providers` / `GET /v1/agents` response shapes; the
  TUI reuses the existing dashboard-driven Providers pane (seeded from the
  same routes) rather than a second implementation. No new dependency, no
  CSP change, no paid call.
- Web UI specifics (UF-03, UF-06): create/edit in a modal dialog (brand-guide
  §05, focus-trapped, ESC cancels, returns focus); every rendered control is
  wired or removed; lists carry explicit loading/empty/error/success states
  (reuse of the existing FailureState/explicit-states machinery); pagination
  is out of scope here (UF-05 is R-U01's change). Keyboard and WCAG 2.2 AA
  (§05 Quality and accessibility) with the existing design tokens/tone
  authority; no colour-only state.

## Capabilities

### New Capabilities

- (`provider-and-agent-management` — new capability directory
  `specs/provider-and-agent-management/spec.md`? No: see below. The delta
  files below carry the new requirements; capability ownership is assigned to
  the existing capabilities listed as modified, plus one new requirement in
  `setup-discovery` for registered-custom probing.)

- `provider-eligibility`: ADDED — a disabled provider/agent withholds its
  candidates (`eligible()` gains the reason `provider-disabled`; the closed
  Reason set gains it in canonical position). MODIFIED: none — `eligible()`
  stays pure; the registry check feeds the candidate's `providerEnabled` flag,
  supplied by the caller (see design).
- `provider-accounts`: ADDED — governor records are metadata-only (no
  credentials; keys bound to their registered origin), human-principal-gated,
  audited; account creation for a registered provider uses the existing
  account flow unchanged; delete-in-use refused or honestly reassigned
  (keys never reassigned).
- `setup-discovery`: ADDED — a registered custom provider is probed by its
  stored base URL only on explicit test under the strict outbound policy
  (HTTPS-only, DNS-refusal + IP pinning, no redirects; loopback still the
  only discovery probe; never by background discovery), and a discovered
  agent row can seed an agent record.
- `configuration`: no change.
- `web-ui`: MODIFIED — `Providers hub combines discovery and overlay with
  health and tests` (the hub now also lists registered providers/agents and
  offers the management controls; all scenarios preserved, see delta).
  ADDED — Providers/Agents management views over the new routes (create/edit
  modal, enable/disable, delete with confirmation and in-use refusal),
  keyboard/WCAG, explicit states, secrets never rendered.
- `tui`: ADDED — TUI Providers/Agents panes and CLI list render the same
  routes (read-only where the human gate applies; mutations via the shared
  command palette actions only where a human principal is present).
- `client-api`: ADDED — the new routes, scope table rows (human gate on the
  privileged direction) and error envelope uses (`409 provider-in-use`).
- `store`: ADDED — `providers` and `agents` tables (metadata only),
  append-only migration, indexes; no secret column exists.
- `key-vault`: MODIFIED — "Vault mutations never echo a secret" gains seed
  behaviour: a provider record created with a key reference posts the secret
  once to `/v1/vault/keys` (existing route) and stores only the key id;
  `Provider records carry no secret` requirement, scenario-preserving.
- `worker-execution` / `worker-sandbox`: ADDED — a disabled agent and a
  custom-CLI argv template (absolute owner-owned executable, `shell: false`,
  allowlisted environment, level ≥ configured floor) enter
  `ExecutionBackend.start` only with a current lease; a disabled agent is
  never started.

### Modified Capabilities

- `web-ui` — MODIFIED `Providers hub combines discovery and overlay with
  health and tests` (hub lists registered providers/agents; delete/disable
  controls added; health/test behaviour unchanged).
- `provider-eligibility` — MODIFIED only in the sense of an ADDED Reason;
  `eligible()` contract text is restated in the delta with all scenarios
  preserved and the new reason added in canonical order.

## Impact

- Affected code (later implementation change): `packages/devweft/src/store/`
  (migration + port methods), `packages/devweft/src/api/api.ts` (routes,
  kinds, admission wiring), `packages/devweft/src/discovery/detect.ts`
  (seed + probe seams), `packages/devweft/src/models/index.ts` (`Reason`
  set + one gate branch, tested first), `packages/devweft/src/cli/` (list
  commands), `packages/web/src/` (providers/agents views), TUI panes; audit
  via the existing `store.appendEvent` with kinds `provider-created`,
  `provider-updated`, `provider-deleted`, `provider-enabled`,
  `provider-disabled`, `agent-created`, `agent-updated`, `agent-deleted`,
  `agent-enabled`, `agent-disabled` (actor = principal id; no secret in
  payload — only ids, kind and changed field names).
- No new dependency. No ADR change: ADR-021 (eligibility), ADR-017 (store),
  ADR-041 decision 2 (vault-only secrets) all already authorise this shape;
  adding `provider-disabled` to the Reason set is a delta within ADR-021's
  closed-set process (see design Open Questions).
- Out of scope: pagination (UF-05, R-U01), search (UF-09), KPI set (UF-10),
  realistic seed data (UF-11), task/OpenSpec sync (R-U03), remote-access
  management of these records (remote principals are refused mutations),
  non-OpenAI-compatible provider protocols beyond the known-kind catalogue,
  running a built-in editor for endpoint config, and any change to CSP,
  admission, or the vault backends.
- Owner approval required: none beyond the standing decisions above. Open
  questions recorded in design: OQ-1 (gate direction; settled — human gate on
  the privileged direction), OQ-2 (non-loopback probe only on explicit test
  under the outbound policy; settled).

## Traceability

- PRD: DW-003 (terminal-first with local web UI), DW-005 (extensible
  providers and coding harnesses), DW-006 (multiple authorised accounts),
  DW-009 (independent execution and review), DW-010 (durable recovery),
  DW-021 (student accessibility), DW-022 (professional quality — audit
  trail), DW-023 (cost and privacy — free-only).
- ADR: ADR-017 (store), ADR-018 (client-api), ADR-019 (web UI), ADR-020
  (TUI/CLI), ADR-021 (eligibility/accounts), ADR-022 (`SandboxBackend`),
  ADR-031 (configuration), ADR-036 (OpenSpec workflow), ADR-038
  (integration), ADR-039 (worker ops — agent-manager adapter reuses the
  same records), ADR-041 (guided setup, vault), ADR-042 (agent plugins —
  discovery seeding reuses its detection).
- Owner feedback: UF-07 (providers add/edit/delete/disable), UF-08 (agents
  add/edit/delete/disable), UF-03 (create in modals), UF-06 (every control
  works or is removed), UF-14 (one shared Web UI/TUI data and process
  model), TF-01 (brand-guide §04/§05 terminal and interaction patterns).
- EXECUTION.md: no `EXECUTION.md` exists yet; `docs/planning/MASTER-` /
  `DEVELOPMENT-PLAN.md` scenarios are not affected by this spec-only change.
- GitHub issue: none yet.

