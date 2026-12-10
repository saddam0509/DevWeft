# Design: M7-04b specialist tools on the per-attempt MCP server

## Context

This change completes the living `specialist-integrations` spec (DW-025)
surface already specified in
`openspec/specs/specialist-integrations/spec.md`; it does not restate
those rules. It builds on M7-04's landed activator
(`packages/devweft/src/specialists/activate.ts`): approval + digest
gates, lease fencing (`assertLiveLease`), per-`(taskId, token)`
registration, in-flight abort at lease end, and redaction at the
activator and host boundaries. The archived M7-04 design's closing
architect-review note names this follow-up explicitly: "expose active
specialist tools on the per-attempt MCP server (the fenced `callTool`
path exists)".

Consumed ports, referenced by capability name and not restated here:

- `specialist-integrations`: activator contract — `activationFor`
  (active plugins + tool names) and fenced `callTool`.
- `mcp` task-tool server (ADR-014/017/018): the fixed built-in tools,
  the per-attempt capability socket, the stdio forwarder.
- `plugin-host` (ADR-034): `McpToolDescriptor`
  (`{ name, description?, inputSchema? }`) and `McpToolOutcome`
  (`{ text, isError, structuredContent? }`) — the shapes an adapter
  already exposes.

## Goals / Non-Goals

**Goals:**

- A leased task's worker sees the tools of the specialists active for
  its task in `tools/list` and can call them over the existing
  per-attempt MCP path, forwarded controller-side through the
  activator's fenced `callTool`.
- No other task's tools are ever listed or callable here; after
  deactivation the tools disappear from the listing and calls fail with
  a clear error.
- Results returned to the worker are the activator's redacted output,
  labelled data, never instructions the controller acts on.

**Non-Goals:**

- Any API route or CLI listing of specialists.
- Changing activation, matching, or deactivation semantics in the
  activator (one read accessor for descriptors only).
- Recording adapter file outputs from MCP calls.

## Decisions

### Naming: `specialist.<plugin>.<tool>`

Adapter tool names are arbitrary strings from a plugin manifest's
process; the fixed built-ins (`task_complete`, `checkpoint`,
`knowledge.search`, `browser.check`) must never be shadowed. Each
exposed specialist tool is therefore listed and called as
`specialist.<plugin>.<tool>`. The name is reversible only by trying the
activator's own exposed set: the MCP layer resolves a called name by
matching it against the live activation's tools for this task — never by
splitting the worker-supplied name into plugin/tool guesses. A name
that matches no exposed tool for this attempt's task is refused without
touching any adapter. The first segment is a reserved prefix: an
adapter literally named such that its composed name collides with a
built-in is impossible because only the reserved prefix composes names.

### Listing is computed live, per attempt, from the activator

`tools/list` returns the fixed built-ins followed by the specialist
entries for this attempt's task only. The controller-side list is
computed at request time from the activator's registration
(`activationFor(taskId)` plus the descriptor accessor below), keyed by
the server's own `(taskId, owner, token)` — never from worker
arguments. Because the listing is computed live, deactivation is
automatic: once the lease ends the activator registration is gone and
the tools vanish from the next listing; nothing is cached in the MCP
layer. In the direct server the seam is read on every `tools/list`;
in the socket path the stdio forwarder fetches the listing from the
controller socket (below) on every `tools/list`.

Descriptors: `activationFor` today returns tool *names* only. To list
useful entries (description + input schema) the activator gains one
read accessor, `toolDescriptorsFor(taskId)`, returning
`[{ plugin, name, description?, inputSchema? }]` for the live
registration (empty when inactive). The descriptors are the ones
captured from `running.listTools()` at activation — the same set
`callTool` fences against. If adding the accessor proves unnecessary
because names suffice for the listing, the MCP layer may list
description-only entries; the descriptor accessor is preferred because
workers need the input schema to call a tool correctly.

### Call path: fenced activator `callTool`, redacted data out

A `tools/call` whose name resolves to an exposed specialist tool for
this attempt's task is forwarded to
`specialists.callTool({ taskId, owner, token, plugin, tool, args })`
with the server's fenced identity. The activator re-checks the lease
fence and registration before touching the adapter (another task, a
stale token, an unknown plugin or unlisted tool is refused there), so
the MCP layer adds no second, weaker check — it only refuses names
that are not exposed for this task before calling. Outcomes map to MCP
tool results as: text = the activator's redacted text prefixed with a
data label, `isError` = the outcome's `isError`, structured content =
the outcome's structured content merged with
`{ source: 'data', plugin, tool }`. A `SpecialistError` (or any
activator refusal) becomes a tool error result carrying the refusal
message — e.g. after lease end: "no active specialist activation for
task …" — never a JSON-RPC internal error exposing internals, and
never adapter output. The controller executes nothing from the text:
it is delivered as data only (ADR-034), exactly as `knowledge.search`
labels its results.

Tool arguments pass through unchanged as a JSON object (a non-object
argument payload is treated as `{}`); argument *validation* against the
tool's advertised schema stays the adapter's business inside its
sandbox, as with plugin tools generally.

### Socket path: authenticated live listing, no caching

The stdio child (`createSocketForwarder`) holds no store and no
activator. Its `tools/list` currently answers locally with the fixed
built-ins. For specialist tools it must ask the controller: the
forwarder sends a capability-authenticated `tools/list` request over
the existing per-attempt socket, and the controller's socket server
answers with the same live listing computation as the direct server
(built-ins + this task's active specialist entries). The forwarder
caches nothing between calls: every `tools/list` re-asks, so a listing
after lease end no longer contains the tools, and a listing before
activation never contained them. If the socket is unavailable the
forwarder falls back to the fixed built-ins (today's behaviour) — it
never invents specialist entries. `tools/call` already forwards every
name over the socket unchanged, and the controller-side socket server
applies the same resolution and fencing as the direct server; an
unknown or other-task specialist name is refused there without
touching an adapter. The capability check is unchanged and applies to
listing requests exactly as to calls (a listing request with the wrong
capability receives no specialist entries).

### Serve wiring (minimal)

`cli/serve.ts` only: `createAttemptSocketServer` gains the dispatcher
activator in its options (next to `knowledge`/`browser`), passed when
the dispatcher builds each attempt's socket server. The dispatcher
already owns the activator and already deactivates it on attempt exit
and shutdown (M7-04), so lease-end disappearance needs no new teardown.
No activator ⇒ the seam is absent ⇒ no specialist entries are listed
and specialist calls are refused, exactly as `knowledge` absent refuses
`knowledge.search`.

### Threat model (security-and-hardening)

- **Assets:** the lease fence (task/owner/token), other tasks' adapter
  access, adapter output containing secrets.
- **Boundary:** the worker (an agent CLI process, possibly
  prompt-injected) → per-attempt socket (capability) → controller MCP
  layer → activator fence → adapter sandbox. Worker-supplied values
  (tool name, args) are hostile: the name is only ever matched against
  the live exposed set, args go only to the fenced `callTool`.
- **Spoofing / elevation:** another task's worker cannot list this
  task's tools because listing keys on the attempt server's own
  task/owner/token; it cannot call them because the activator refuses
  cross-task/stale-token calls before touching the adapter, and the
  MCP layer refuses non-exposed names earlier still.
- **Information disclosure:** listings carry only tool metadata of this
  task's active adapters; results are the activator's redacted text
  (host + activator already redact; the MCP layer adds the data label,
  executes nothing). Refusals are generic tool errors with the refusal
  reason, no stack traces, no store paths.
- **Denial of service:** listing is an in-memory map read; calls are
  bounded by the existing adapter timeouts and the lease-end abort in
  the activator. No new network surface: the existing loopback socket
  only.

### Platform differences

Per ADR-023 the behaviour is identical on Linux, macOS and Windows.
The per-attempt Unix socket itself is unavailable on native Windows in
M1 (existing limitation, unchanged here); the direct MCP server path
works everywhere. Tests use in-memory fakes and temp stores, so they
run on all platforms; socket tests keep the existing win32 skip.

## Risks / Trade-offs

- [Two adapters expose the same tool name] -> Already impossible: the
  activator skips a tool name already exposed by an earlier adapter in
  the same activation, and the composed `specialist.<plugin>.<tool>`
  name includes the plugin, so a collision can only occur within one
  adapter, where the name is used as-is.
- [Listing fetches over the socket add a round-trip per `tools/list`]
  -> Accepted: listings are infrequent (session start / refresh), and
  correctness (live disappearance at lease end) outweighs caching; the
  forwarder falling back to built-ins when the socket is down preserves
  today's behaviour on failure.
- [Worker learns adapter tool metadata it could not otherwise see] ->
  That is the point of the requirement: the tools are exposed only to
  the leased task's worker. Metadata of other tasks' adapters is never
  listed.
- [Adapter output shaped like instructions reaches the worker] ->
  Delivered as labelled data only (ADR-034); the controller takes no
  control action from it, matching `knowledge.search` and the M7-04
  host tests.

## Migration Plan

No store migration, no dependency change, no behaviour change when no
specialist is active. Rollback is removing the seam wiring in
`mcp/index.ts` and `cli/serve.ts` and the descriptor accessor. On
archive this change joins the living spec per ADR-036 (no delta specs:
`skip_specs: true`).

## Scenario → test mapping

Living-spec scenarios (requirements "Per-task activation scope",
"Deactivation at lease end", "Outputs are redacted data") are covered
by named tests in `packages/devweft/src/mcp/specialist-tools.test.ts`
(test names carry the scenario names), using the real activator over a
fake plugin host (the M7-04 `activate.test.ts` fixture pattern) plus a
temp store — no network, no real plugin process:

- Leased task worker can call the tool: `tools/list` on the direct
  server and via the socket forwarder contains
  `specialist.<plugin>.<tool>`; calling it reaches the adapter once and
  returns its data.
- Another task cannot call the tool: a server/forwarder bound to a
  different task does not list the tool, and a direct call is refused
  with the adapter receiving no call.
- Tools are not exposed before lease: with no activation (and with no
  seam at all) the listing is exactly the built-ins and a specialist
  call is refused.
- Lease end removes tools: after `deactivateAll`, the listing no longer
  contains the tool and a call fails with a clear "not active" error,
  adapter receiving no further call.
- Secret-bearing / instruction-like output is redacted data: the
  worker-visible text and structured content carry only the redacted
  form, `source: 'data'`, and no control action is taken.
- Wrong capability on the socket listing receives no specialist
  entries.

## Open questions

- None blocking. The descriptor accessor is the only activator change;
  if the lead architect prefers names-only listings it can be dropped
  without changing the module contract.

## Architect review (2026-12-10)

Reviewed the diff. The task identity for listing and calling specialist tools comes only from the attempt context bound to the authenticated per-attempt socket (`ctx.taskId`), never from tool arguments; calls resolve against the live exposed set and go through the activator's fenced `callTool`, so another task's worker neither sees nor reaches them. Listings are recomputed on every `tools/list` and never cached, so tools disappear at lease end. Outputs are redacted and labelled as data. Merged docs/foundation cleanly. Reran: lint clean; `tsc` 0 errors; `npm run check` (CI=true) 1493 pass / 0 fail / 14 skipped; `openspec validate --strict` valid.
