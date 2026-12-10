# Proposal: M8-03 plugin approvals in the web UI (#75)

## Why

M5-02 added skill approvals to the web UI and left one explicit deferral:
the `web-ui` spec requirement "Plugin approvals deferred to M7-02" states
that no plugin approval control exists because no plugin-approval HTTP
route exists, and the Skills view carries a note saying plugin approvals
arrive with M7-02 (#61). M7-02 and M7-02b have since shipped the plugin
intake core and the loopback API (`GET /v1/plugins`,
`GET /v1/plugins/:id`, `POST /v1/plugins/:id/commands` with
`approve`/`reject`/`revoke`, and the server-enforced full-network
acknowledgement), plus the `devweft plugin` CLI. The web UI is now the
only surface that cannot approve a plugin: a human who discovers a
plugin through the browser must drop to the CLI to decide it. This
change completes the deferred web-ui requirement by replacing it with a
Plugins view that uses only the existing routes.

## What Changes

- New Plugins view in `packages/web` (nav entry "Plugins"): lists plugin
  intakes from `GET /v1/plugins` with intake state, manifest digest and
  licence; each item expands to its approval detail from
  `GET /v1/plugins/:id` — declared port/protocol, read/write paths,
  origins, limits, risk, warnings and stored findings.
- Approve, reject and revoke controls are offered only when the session
  holds `local` scope (the decision endpoint's required scope; an
  approve-only session sees the view read-only). Each decision confirms
  the item (id, name, digest, status) before exactly one
  `POST /v1/plugins/:id/commands` request.
- When a plugin declares network origins, the approval confirmation
  shows the full-network disclosure and an explicit acknowledgement
  checkbox; no approve request is sent until it is ticked, and the
  request then carries `acknowledgeFullNetwork: true`. The server stays
  the authority and refuses anything else.
- Revoke is offered for approved plugins (the API refuses other states;
  the server's envelope message surfaces).
- The Skills view loses its "Plugin approvals arrive with M7-02 (#61)"
  note, and the web-ui deferral requirement is removed in favour of the
  new Plugins view requirement.
- Addition (architect, 2026-12-10): the always-on hardcoded "Evidence
  rendering" demo panel (`EVIDENCE_SAMPLE`/`EvidenceNote`, rendered
  below every view) is removed from the production UI; the inert
  Markdown/diagram renderers stay for real evidence content.
- Plugin-supplied text (name, warnings, findings, approval text) is
  rendered as inert data only; explicit loading, empty and error states;
  keyboard-reachable labelled controls; strict CSP unchanged; no new
  dependency; no API change.

## Out of Scope

- Any change to `packages/devweft` (API, CLI, intake core): the UI uses
  only existing routes.
- Plugin `add` (intake from a folder) in the browser: the controller
  resolves local paths, which has no web equivalent; intake stays a CLI
  action.
- Starting, stopping or reconfiguring approved plugins from the
  browser; activation remains CLI/MCP driven.
- Any `openspec/specs/` edit, ADR change, status/handover update.

## Capabilities

### Modified Capabilities

- `web-ui`: removes the "Plugin approvals deferred to M7-02" requirement
  and adds the Plugins-view requirement (list + detail, scope-gated
  approve/reject/revoke, full-network acknowledgement, inert rendering,
  explicit states).

## Traceability

- PRD: DW-012 (central evolving capabilities library — plugins are
  discovered, scanned and approved like skills), DW-005 (extensible
  providers and harnesses), DW-024 (observability and control — review
  queue), DW-022 (professional quality — audit trail; approvals recorded
  server-side).
- ADRs: ADR-034 (plugin interface — approval shows declared
  capabilities; full-network acknowledgement), ADR-019 (web UI — inert
  rendering, strict CSP, accessibility baseline), ADR-018 (admission —
  local-scope approval; the server stays authoritative, the UI gate is
  presentation only), ADR-024 (skill intake — shared decision path),
  ADR-017 (single writer — the controller owns every mutation).
- GitHub: #75 (this task); #61 (M7-02, completed by M7-02/M7-02b).
- EXECUTION.md: scenario 8 (branch unchanged until human approval —
  the approve control is the human approval surface; its confirmation
  shows the item before mutating, mirroring the existing approvals UX).

## Impact

- `packages/web/src/api.ts`: plugin list/detail clients and one command
  POST, mirroring the skill clients.
- `packages/web/src/plugins.ts` (new): pure view-model helpers (detail
  summary, acknowledgement requirement, command body, control
  predicates) so the decision logic is unit-testable without a browser.
- `packages/web/src/main.tsx`: `PluginsView`, nav entry, acknowledgement
  checkbox state; Skills view note removed.
- `packages/web/src/styles.css`: plugin detail/warning presentation
  (text markers, not colour alone).
- `packages/web/test/`: api client tests, view-model tests, and a
  render test (server-rendered markup) covering the acceptance list.
- No server change, no new dependency, no CSP change.
