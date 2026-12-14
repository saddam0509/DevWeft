# Design: provider-and-agent-management

Answers in the order the proposal raises them. Each question settled here is
traced to a requirement in the delta specs; numbers are referenced from
`tasks.md`.

## 1. What a provider record is (and is not)

**Decision (settles proposal: new append-only tables).**
`providers(id TEXT PRIMARY KEY, kind TEXT NOT NULL, display_name TEXT, base_url TEXT, enabled INTEGER NOT NULL DEFAULT 1, created_at, updated_at) STRICT` and
`agents(id TEXT PRIMARY KEY, kind TEXT NOT NULL, display_name TEXT, command_json TEXT, sandbox_level INTEGER, enabled INTEGER NOT NULL DEFAULT 1, created_at, updated_at) STRICT`,
added as the next store migration (ADR-017). `kind` for providers is
`known | custom | local`; for agents `discovered | custom-cli`.

- Only metadata. No column exists that could hold a credential; the vault
  key id is referenced, never the secret (ADR-041 decision 2; Proposal
  `Providers carry no secret` requirement). `accounts.provider` keeps
  string id — a registered provider id and an account's `provider` string
  are the same id; accounts are not migrated.
- Key-to-origin binding (adds a `key_origin` column: scheme://host:port of
  the endpoint the key was entered for). A bound key is used only against
  that origin; changing `baseUrl` — including a `known`→`custom` conversion —
  clears the binding and requires re-entry. The old secret is never sent to
  the new host.
- A `known` provider's `base_url` is pre-filled from the catalogue at create
  time (read-only thereafter; editing it converts the record to `custom`).
  A `custom` provider requires `base_url` (labelled OpenAI-compatible).
  A `local` provider requires a loopback `base_url` — non-loopback is
  refused at create (`400 bad-request` naming the field).
- An agent record's `command_json` is an argv array (strings only; spawned
  with `shell: false`; no template substitution into a shell). The first
  element MUST be an absolute executable path, owner-owned, not group- or
  world-writable (no PATH lookup — a PATH-resolved binary could be shadowed
  by a planted file). Relative paths and writable executables are refused at
  save. `["opencode", "run", "{prompt}"]`-style templates are out — the
  template is the argv that `ExecutionBackend.start` appends its own
  prompt/flags to, exactly as the `process` adapter does today.
  `sandbox_level` is one of L0/L1/L2 (ADR-022), recorded on the record, and
  SHALL be no weaker than the configured floor; the process runs with the
  sandbox environment allowlist and no vault or token variables.
- Registration never routes: a record becomes a routing candidate only
  through the existing evidence path (catalogue/overlay/listing, ADR-021).
  An unpriced custom provider yields `unknown` price → ineligible under
  free-only until stated in the reviewed overlay. This is the property that
  makes "add any endpoint" safe under UF-07's owner decision.

## 2. Eligibility: where `provider-disabled` lives

**Decision (settles proposal Open Question: provider-disable as a Reason).**
`eligible()` stays pure (ADR-021). The `Candidate` gains
`providerEnabled: boolean` (default true when absent). `eligible()` adds the
reason `provider-disabled` in canonical order **after `signed-out`** (i.e.
`... training-consent-missing | signed-out | provider-disabled | limit-paused
| denied | not-allowed`), and `recoveryCandidates()` inherits the exclusion
because it filters on `eligible().eligible`. Test first in
`models/eligible.test.ts` (existing harness): a candidate with
`providerEnabled: false` yields reasons exactly `[provider-disabled]` when
otherwise eligible, and the closed-set scenario in the delta lists it.

Rationale: the governor (controller) owns the `providers.enabled` column and
the candidate builder (`controller`'s existing candidate construction joins
`enabled` at call time, like `limit_pauses`). Putting the gate in
`eligible()` keeps one auditable reason ordering everywhere (roles preview,
scheduler, recovery) instead of three ad-hoc filters. The closed Reason set
is extended deliberately here, with the delta amending the
`Reasons form a closed set` requirement text (scenario-preserving).

**Disabled agent** is a separate gate, not a Reason: `ExecutionBackend.start`
refuses a leased task whose agent record is disabled (event `attempt-refused`
with `reason: 'agent-disabled'`, existing event shape), and the scheduler
never leases to it. Running processes are not killed by a disable (mirrors
provider disable), only new leases.

**Race:** the enabled check is re-read inside the lease transaction, not only
at candidate-build time — a provider disabled between build and commit refuses
the lease. Running tasks on a disabled provider are counted and that count
(`runningOnDisabledCount`) rides the records into both the Web UI hub row and
the TUI Providers pane next to the state word.

## 3. Routes (loopback, versioned, existing admission)

All under `/v1/`, error envelope unchanged, admission unchanged (ADR-018).
New kinds (route table in `api/api.ts`):

| Route | Scope | Notes |
|---|---|---|
| `GET /v1/providers` | `read` | list, `?enabled=true\|false\|any` (default `any`) |
| `GET /v1/providers/:id` | `read` | one record or 404 |
| `POST /v1/providers` | `local` + human gate | create; body `{kind, displayName?, baseUrl?, keyId?, models?}` |
| `PUT /v1/providers/:id` | `local` + human gate | update displayName/baseUrl (known→custom on baseUrl change) |
| `POST /v1/providers/:id/enable` | `local` + human gate | enable is the privileged direction (see below) |
| `POST /v1/providers/:id/disable` | `local` | disable only reduces what can route |
| `DELETE /v1/providers/:id` | `local` + human gate | `?reassignTo=<providerId>` optional |
| `POST /v1/providers/:id/test` | `local` | **existing route**, extended to resolve registered records (§5) |
| `GET /v1/agents` | `read` | list, `?enabled=` filter as above |
| `GET /v1/agents/:id` | `read` | one record or 404 |
| `POST /v1/agents` | `local` + human gate | create `custom-cli` only (registers an executable); `discovered` kinds are seeded (§6) |
| `PUT /v1/agents/:id` | `local` + human gate | custom-cli: displayName/command/sandboxLevel |
| `POST /v1/agents/:id/enable` / `disable` | `local` | any kind |
| `DELETE /v1/agents/:id` | `local` | custom-cli only; refused while leased |

Human principal gate: the same check the vault routes run today (human
principal at the local CLI/TUI/UI; remote/agent/architect principals refused
with `403 insufficient-scope`). It guards the privileged direction — provider
**enable/create/update/delete** and agent **create/update** — the writes that
register an endpoint or an executable or bring one back into routing
(DW-022, DW-023). Provider/agent **disable** needs only `local` scope:
removing something from routing/running is the safe direction. The existing
Host/Origin admission runs before all of this — a foreign `Origin` is refused
before the human check (CSRF protection unchanged).

Validation (400 `bad-request`, envelope names the field): unknown `kind`;
custom provider without `baseUrl`; non-loopback `baseUrl` for `local`;
`command` empty, non-array, shell metacharacters, or containing a NUL;
`sandboxLevel` outside L0–L2; duplicate id on create is `409`. Deleting a
provider with references and no valid `reassignTo` → `409 provider-in-use`
with the reference count in the envelope detail (never a silent cascade).
Reassignment moves tasks and routing references only (`accounts.provider`,
overlay rows, role references) — vault keys are NEVER reassigned between
providers: a key is bound to its registered origin (§1), so keys naming the
deleted provider stay pointing at it and become unusable until re-registered.
Ordering (honest, not atomic): the store-side move + delete commits in one
transaction first; then `allowedRunners` is rewritten in config (config lives
outside the store). If the config rewrite fails, the record stays deleted,
the response names the stale entries, and one audit event records the partial
state — no silent resurrection, no hidden half-state.

## 4. Audit

Every lifecycle mutation appends one `store.appendEvent` row (existing port,
no new table): kinds `provider-created | provider-updated | provider-deleted
| provider-enabled | provider-disabled | agent-created | agent-updated |
agent-deleted | agent-enabled | agent-disabled`; `actor` is the principal
id from admission; `payload` carries `{ id, kind, changed: string[] }` —
ids and field **names** only, never values, never a key id beyond the
provider id itself. The event is written in the same transaction as the row
change; a failed validation writes nothing. The two-step reassignment
(§3) records its partial state in the same event when the config rewrite
fails. History route therefore shows the sequence without a new surface
(UF-14: one audit trail for both UIs).

## 5. Connection test, outbound probe policy, and owner attestation (OQ-2)

`POST /v1/providers/:id/test` already exists (M9-03/R-N16). This change
extends its id resolution: a registered provider id resolves to its stored
`base_url` (one minimal list-models call, 10 s timeout, vault key by
reference — unchanged shape `{ ok, latencyMs, detail, checkedAt }`, response
content never stored). Discovery background probing stays loopback-only
(unchanged `setup-discovery` requirement); a non-loopback custom endpoint is
contacted **only** when a user explicitly tests or refreshes it — never by
the discovery scan, never at registration. Registration itself makes no
network call (fails closed, testable without network).

**Outbound probe policy (new network code — stated honestly).** Production
today wires `createLoopbackHttpProbe()` (serve.ts:3249; refuses non-loopback),
so probing a registered `custom`/`known` endpoint needs a new outbound probe
behind the same `HttpProbe` seam — this change does not pretend otherwise.
That probe SHALL:
- allow HTTPS only (`http` only for an explicitly `kind=local` record bound
  to loopback, via the existing loopback probe);
- resolve DNS itself, refuse link-local, link-local metadata
  (`169.254.169.254`), private and loopback results (except `local` kind),
  and pin the resolved IP for the TCP/TLS connection (no TOCTOU re-resolution);
- follow no redirects (3xx → `ok: false` naming the redirect);
- use no `PROVIDER_ENV_VARS` environment fallback for custom ids (a custom
  id must not silently inherit a catalogue endpoint or another key);
- refuse custom ids that collide with catalogue ids at create (`409`).

Custom-declared `models[]` on create are stored as catalogue evidence with
no `cost` (price class `unknown`) — listing evidence with source `custom`
(not `runner`/`gateway`/`overlay`). They are visible in the UI as
unverified, never routed under free-only.

**Owner attestation (how a custom provider becomes usable under free-only).**
There is exactly one door, and it is the existing reviewed-overlay path: a
human principal confirms `appendOverlayEntry` with cost `0/0`, `reviewedBy`,
`reviewedAt` and `evidence`, written owner-only and audited (§4 kinds do not
apply — the existing overlay audit applies). `eligible()` is unchanged: the
attested entry is ordinary overlay evidence, so price class becomes `free`
and the candidate can pass all other gates. A `baseUrl` change invalidates
the attestation (the candidate returns to `spend-unknown`; the overlay entry
itself is left in place but no longer matches the provider's origin — the
candidate builder joins attestation by provider id **and** current origin).
No new attestation field, no bypass of `eligible()`.

## 6. Seeding discovered agents (UF-08 proposal)

`createDiscoveryService().scan()` already reports
`opencode | claude-code | codex` (plus `gemini-cli`, `cursor-agent`). On
first `serve` start after this migration, one `agents` row per *installed*
discovered agent is seeded (`kind=discovered`, `command_json` = the resolved
argv the `process` adapter uses today, `sandbox_level` = the configured
default). Seeding is idempotent and never overwrites an edited record.
Discovered rows are disable/enable-only: `PUT`/`DELETE` on them →
`403 insufficient-scope` with detail `discovered agents are managed by
discovery`. This settles UF-08's open question as proposed (detected agents
+ custom CLI command, behind existing sandbox levels).

## 7. Shared view model → Web UI and TUI (UF-14, TF-01)

One data model: the two GET list routes return
`{ providers: ProviderRecord[] }` / `{ agents: AgentRecord[] }` where a record
is `{ id, kind, displayName, baseUrl?, command?, sandboxLevel?, enabled,
createdAt, updatedAt }` — metadata only, no key material, no env values.
Both UIs render from this alone plus `GET /v1/setup/discovery` (health) and
`GET /v1/vault/keys` (fingerprint badges). There is no second TUI data path:
the Ink TUI keeps its existing dashboard-driven Providers pane and gains an
Agents pane fed by `GET /v1/agents`; the plain CLI gains `devweft providers
list` / `devweft agents list` (read-only) and `… disable/enable` (human
gate, because the CLI is a human principal). Mutation controls in TUI are
command-palette actions that POST the same routes; the Ink process never
touches the store directly (ADR-018/ADR-020 unchanged).

Web UI (brand-guide §05; TF-01 is the TUI sibling change, this change just
must not contradict it):

- Create/edit in a **modal dialog** (UF-03): labelled fields, inline
  validation mirroring §3 (same messages), focus trapped, ESC/cancel leaves
  no partial record, focus returns to the invoking row control. Delete is a
  confirmation dialog naming the record; when the server answers
  `provider-in-use`, the dialog offers the reassignment select listing only
  enabled providers and retries once with `reassignTo`.
- Every control works or is removed (UF-06): row actions are enable/disable
  (label names the current state), edit, delete, test; the test button
  reuses the existing hub test behaviour. No decorative arrows (UF-04 is
  R-U01's polish pass; this change adds none).
- Lists carry the existing explicit states (loading skeleton with
  `role="status"`, contextual empty copy with the CLI hint, error envelope
  message + retry, success). State is never colour alone (icon + label,
  existing tone authority). Keyboard path: every control reachable, visible
  focus, dialogs trap/restore (existing `ui` requirements). WCAG 2.2 AA via
  the existing design tokens; no CSP change (same-origin SPA, ADR-019).
- Secrets: the create dialog's optional key field is a password input posted
  once to the existing `POST /v1/vault/keys` (per `key-vault` delta);
  clearing after send; only the returned fingerprint is shown. The record
  itself never carries it.

## 8. Platform notes

- Store migration is SQLite via `node:sqlite` (ADR-017) — additive only,
  runs on Linux/macOS/Windows identically; `ON CONFLICT` upsert semantics
  already used by accounts/vault rows.
- `local` kind's probe reuses the existing `HttpProbe` seam (refuses
  non-loopback). The new outbound probe (§5) is new network code behind the
  same seam: HTTPS-only, DNS-pinned, no redirects; TLS verification uses
  Node's built-in trust store (no new dependency). Custom-CLI executables
  are absolute paths only (no PATH lookup, so no platform shim differences);
  ownership/writability checks use `lstat` mode bits on all three platforms.
- No OS-specific behaviour in the UI/TUI layer.

## 9. Tests (deterministic, no paid calls, no network)

- Store: migration 6→7 round-trip, unique id, metadata-only columns
  (schema has no secret-bearing column), enabled default.
- `eligible()`: new `provider-disabled` reasons (otherwise-eligible,
  combined-with-others ordering, recovery exclusion) — failing test first.
- API: each route's scope/human-gate matrix (403s incl. enable-direction and
  bad-Origin-before-human-check), validation 400s naming the field,
  `409 provider-in-use`, reassignment ordering (store commits, config rewrite
  failure named, keys never reassigned), key-unbind on baseUrl change,
  disable→next-scheduling-pass withholding + lease-transaction recheck,
  audit rows written (and not written on refusal), custom-id/catalogue
  collision `409`, owner-attestation path (appendOverlayEntry + invalidation
  on baseUrl change).
- Outbound probe (fake DNS/connection seams, no real network): HTTPS-only,
  private/link-local/metadata/loopback refusal after resolution, IP pinning,
  redirect refusal, no env fallback for custom ids.
- Web UI: modal create/edit/delete flows against a fake client (existing
  harness), explicit states, keyboard focus trap/restore, no secret in DOM
  or storage. TUI: panes render the shared shape (existing Ink test
  harness), disabled agent row labelled.

## 10. Open questions

- **OQ-1 (settled in design; owner confirmable):** the human gate guards the
  privileged direction — provider enable/create/update/delete and agent
  create/update; disable (both kinds) needs only `local` scope. If the owner
  wants symmetry, the gate can tighten later without a schema change.
- **OQ-2 (settled):** no network call at registration; a non-loopback custom
  endpoint is probed only on explicit test under the §5 outbound policy.
  Background discovery remains loopback-only.
- **OQ-R1 (for implementation):** the exact canonical position of
  `provider-disabled` in the Reason declaration order — proposed after
  `signed-out`; implementation may reorder if tests show a cleaner grouping,
  but the delta's closed-set scenario pins the order.
- No ADR conflict: the change extends ADR-021's Reason set by delta (the
  process ADR-021 itself provides) and adds store tables under ADR-017;
  no new dependency, spend, install or GitHub setting is required.

