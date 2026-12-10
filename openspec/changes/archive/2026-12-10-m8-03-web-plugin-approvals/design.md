# Design: M8-03 plugin approvals in the web UI (#75)

## Context and evidence

The plugin API already exists end to end (M7-02/M7-02b); this change adds
no route and edits nothing in `packages/devweft`. Verified against source:

- Routes (`packages/devweft/src/api/api.ts`): `GET /v1/plugins` (read) →
  `{ plugins }` from `serializeSkillIntake` (id, sourceName, origin,
  licence, **treeDigest** — the manifest digest, provisionalRisk, status,
  timestamps); `GET /v1/plugins/:id` (read) → `{ plugin }` from
  `serializePluginDetail` (the intake row plus `name`, `version`, `port`,
  `protocol`, `pluginKind`, `entry`, `readPaths`, `writePaths`, `origins`,
  `maxMemoryMb`, `maxTimeMs`, `fullNetwork`, `windowsReducedIsolation`,
  `risk`, `warnings`, `text`, `findings`); unknown id → 404 envelope.
  `POST /v1/plugins/:id/commands` (local scope) delegates to
  `ServeHandler.handlePluginCommand`: `approve` (with
  `acknowledgeFullNetwork` only when the body sets it `true` → the
  server refuses `FULL_NETWORK_NOT_ACKNOWLEDGED` otherwise), `reject`,
  `revoke`; every mutation passes `requireHumanPrincipal` server-side.
- The CLI (`packages/devweft/src/cli/plugin.ts`) is the behaviour this UI
  mirrors: `show` prints the `describeForApproval` text; `approve` prints
  it first and refuses client-side when `fullNetwork` is true without
  `--acknowledge-full-network`. The UI reproduces that ordering
  (disclosure shown, ack required, then one POST) and sends the same
  body: `{ command: 'approve', acknowledgeFullNetwork: <bool> }`,
  `{ command: 'reject' }`, `{ command: 'revoke' }`.
- Intake statuses come from the shared decision path (`decideIntake`):
  `inspected` (low risk + known licence + completed scans, one-click
  eligible), `review` (medium, or low with gaps), `blocked` (high risk),
  `approved`, `revoked`. The server refuses approving `blocked` plugins
  and any plugin without an inspected digest.

## Decisions

**D1 — Scope gate matched to the endpoint.** Controls render only when
the session holds `local` scope (`plugin-scope.ts` `canDecidePlugins`):
the plugin decision endpoint is `scope: 'local'` behind
`requireHumanPrincipal`, so the wider task-approval `canApprove`
(`local` or `approve`, correct for the approve-scoped task routes and
unchanged for Skills/Tasks) would offer approve-only sessions controls
the endpoint refuses. The server stays authoritative (ADR-018); the UI
gate is presentation only. Without `local` scope the view shows the
"shown for review only" note.

**D2 — Pure view-model module `src/plugins.ts`.** Node's test runner
cannot import `.tsx` (`ERR_UNKNOWN_FILE_EXTENSION`, verified), so — like
`diff.ts`, `failure.ts`, `scope.ts` — all decision logic lives in a pure
`.ts` module the render test can import: acknowledgement requirement
(`fullNetwork === true`), the command body builder (flag included only
on acknowledge), detail confirmation text, list-row text. The component
in `main.tsx` stays thin: fetch state + events.

**D3 — Detail fetched on expand, ack derived from the detail.** The list
route carries no port/origins/`fullNetwork`, so the detail is fetched
when a user expands an item (lazy, one fetch per item, cached in state).
The approve confirmation shows the detail (approval `text` — which
already carries the full-network warning — plus structured fields) and,
when `fullNetwork`, a labelled checkbox "I acknowledge this plugin gets
full network access". Confirm stays disabled until ticked; the body then
carries `acknowledgeFullNetwork: true`. For non-full-network plugins
the body carries the flag as `false` (the server only honours `true`;
mirrors the CLI). If the detail fetch failed, the item shows the
classified failure with retry and offers no controls — never approve
blind.

**D4 — Control availability by status.** Approve/reject render for
`inspected`/`review` (decidable states); revoke renders for `approved`
(the only state the API can revoke — the server still refuses anything
else with a surfaced envelope). `blocked` shows a blocked note, no
controls; `revoked` shows its state, no controls. Every decision goes
through the same confirm-then-send-one-POST pattern as Skills, with a
notice line on success or the envelope message on failure, then a
reload.

**D5 — Inert rendering, no new dependency.** All plugin text renders as
React text children (never `dangerouslySetInnerHTML`); the approval
`text` renders in a `<pre>` like the Mermaid source view. Findings
render as text lines (severity, code, file:line, message) — state is
carried by text, not colour alone. The render test server-renders the
view-model's row/detail markup via ReactDOMServer and asserts escaped
output; it skips with a reason when `react-dom` is not installed
(`test/deps.ts`), keeping `npm run check` install-free.

**D6 — States mirror the other views.** Loading (`role="status"`),
empty list ("No plugin intakes recorded."), classified failure via
`FailureView` with retry (network → unreachable; envelope → message;
empty list collapses to the explicit empty state like Skills). Nav gains
a "Plugins" button with `aria-current`; the Skills view's deferred-note
paragraph is removed.

## API client (`src/api.ts`)

Mirrors `listReviewSkills`/`postSkillDecision` exactly:
`listPlugins()` → `GET /v1/plugins` (no status filter: the view shows
every intake state, since revoke needs `approved` rows and the list
route returns all states when no `?status=` is given);
`getPlugin(id)` → `GET /v1/plugins/:id`;
`postPluginCommand(id, body)` → one POST to
`/v1/plugins/:id/commands`, envelope classified via `classifyFailure`.

## Risks and mitigations

- **Approving without seeing the detail** — controls exist only after a
  successful detail fetch; the confirmation repeats id, name, digest,
  status, and (for full-network) the disclosure + checkbox.
- **Double-send on double-click** — confirming clears state immediately
  and sends one POST, matching the Skills pattern; the server records
  one approval row per digest.
- **Stale list after a decision** — reload after success; failures show
  the envelope message without claiming a state change.
- **Port-field type drift** — the UI treats `port` as opaque text
  (`String(...)`); the server's `PluginPort` union is not mirrored.

## Platform notes

No platform-specific behaviour in the web UI (ADR-023): the server's
Windows reduced-isolation warning arrives inside the detail `warnings`
and renders as text like any other warning.

## Open questions settled

- List or review-only? → All plugin intakes (approve/reject need
  `inspected`/`review`; revoke needs `approved`), so no `?status=`
  filter — the read route supports both, the view shows everything.
- Where does the ack checkbox live? → In the approve confirmation,
  beside the disclosure, gating the Confirm button (D3) — the same
  explicit acknowledgement the server enforces.
- `add` in the browser? → Out of scope: the controller resolves local
  folder paths; intake stays CLI.

## Architect review (2026-12-10)

Reviewed the diff (with the epoch-2 backup review). Plugin decision controls are offered only to sessions holding `local`, matching the server's local-only plugin command route; `approve` sends `acknowledgeFullNetwork: true` only after the box is ticked, and the server stays the authority. All plugin-supplied text renders as React text children (the only HTML sink remains the escaped Markdown renderer). The always-on "Evidence rendering" demo panel found by the end-to-end run is removed. Reran: lint clean; `tsc` 0 errors; web tests 64 pass; web build ok; `npm run check` (CI=true) 1494 pass / 0 fail / 14 skipped; `openspec validate --strict` valid.
