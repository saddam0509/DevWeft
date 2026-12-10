# Tasks: M7-04b specialist tools on the per-attempt MCP server

## 1. Specification

- [x] 1.1 Create change `m7-04b-specialist-mcp`: `proposal.md`
  (DW-025, DW-022, DW-023; ADR-034, ADR-014, ADR-017, ADR-018, ADR-033,
  ADR-022; GitHub #71), `design.md` (naming, live listing, fenced call
  path, socket listing, threat model, scenario map), this `tasks.md`;
  `skip_specs: true` (behaviour already approved in
  `openspec/specs/specialist-integrations/spec.md`); verify with
  `openspec validate m7-04b-specialist-mcp --strict`

## 2. Implementation (tests first, `node:test`, next to the code)

- [x] 2.1 `packages/devweft/src/specialists/activate.ts` + `index.ts`:
  read accessor `toolDescriptorsFor(taskId)` returning the descriptors
  captured at activation (`plugin`, `name`, `description?`,
  `inputSchema?`), empty when inactive; covered by
  `specialist-tools.test.ts` ("toolDescriptorsFor exposes descriptors
  only while active")
- [x] 2.2 `packages/devweft/src/mcp/index.ts`: optional controller-side
  `specialists` seam (`McpSpecialistSeam`) on `McpServerOptions` /
  `AttemptSocketServerOptions` / `handleToolCall`; live `tools/list`
  via `listedToolsFor` (built-ins + this task's
  `specialist.<plugin>.<tool>` entries); fenced specialist `tools/call`
  resolving only against the live exposed set and returning redacted
  data labelled `source: 'data'`; clear tool errors after deactivation;
  `createSocketForwarder` fetches the live listing from the controller
  socket per `tools/list` (capability-authenticated, synthetic
  `listing-*` ids, no caching, built-ins fallback when the socket is
  down); `runMcpStdio --self-test` unchanged (built-ins only — the
  child cannot know the listing without the socket)
- [x] 2.3 `packages/devweft/src/mcp/specialist-tools.test.ts`: real
  activator over a fake plugin host + temp store (M7-04 fixture
  pattern); 11 named tests for the living-spec scenarios — leased
  worker lists and calls (direct + socket); another task neither lists
  nor calls (adapter receives no call, direct + socket); no tools
  before lease / without a seam; gone after deactivation with a clear
  "not active" error (direct + socket, same forwarder instance);
  secret-bearing output redacted and labelled data; instruction-like
  output inert; wrong socket capability gets no specialist entries
- [x] 2.4 `packages/devweft/src/cli/serve.ts` (minimal): pass the
  dispatcher's existing `specialists` activator to each attempt socket
  server beside `knowledge`/`browser`

## 3. Checks

- [x] 3.1 `npx tsc --noEmit -p .` — 0 errors (after `npm ci
  --ignore-scripts`; node_modules not committed)
- [x] 3.2 `npm run check` green: 1476 tests / 1471 pass / 0 fail /
  5 skipped, also with `CI=true`; `npm run lint` clean
- [x] 3.3 `openspec validate m7-04b-specialist-mcp --strict` green

## 4. Integration

- [x] Lead architect reviews, archives and updates status
