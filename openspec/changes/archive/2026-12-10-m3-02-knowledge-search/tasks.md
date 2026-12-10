# Tasks

Implements the living spec `openspec/specs/knowledge-search/spec.md` (no delta; `skip_specs: true`). Each task names its files and the check that proves it. Tests first (`node:test`, next to the code).

## 0. Approval

- [x] 0.1 Lead architect approves this change for implementation (the living spec is already approved; no new dependency, ADR change, spend or install — `node:sqlite` FTS5 was accepted in ADR-025).

## 1. Controller ownership (serve)

- [x] 1.1 `packages/devweft/src/cli/serve.ts`: `ServeHandler.knowledgeIndex()` lazily constructs and caches one `KnowledgeIndex` from the handler's data root and repository map (constructor option `repositories`), with an `onCorrupt` callback recording a `knowledge.index-rebuilt` store event; `closeKnowledgeIndex()` for shutdown; `runServe` passes `options.dispatch?.repositories` to the handler and closes the index on shutdown. Tests in `cli/serve-knowledge.test.ts`: same instance returned twice, fresh instance after close, search through the handler returns synced rows.
- [x] 1.2 `packages/devweft/src/cli/serve.ts`: `ServeDispatcherOptions.knowledge?` handed to each attempt's socket server in `dispatchOne`; `runServe` passes the handler's delegating seam (`knowledgeSearchSeam()`, resolves the current instance per call so close/reopen never strands a consumer). Tested end-to-end in task 3.2.

## 2. API route (api)

- [x] 2.1 `packages/devweft/src/api/api.ts`: `KnowledgeSearchSeam` declared locally; `createApiServer` options gain `knowledge?`; route `GET /v1/projects/:id/knowledge/search` (scope `read`) admitted by `admit()` before handling; `q` required, `kind` enum-validated, `limit` numeric-validated; response `{ projectId, source: 'data', results }`; kind post-filter (request 100, filter, slice); seam absent → 501 envelope; seam throws → 503 `knowledge-unavailable`. Tests in `api/knowledge-search.test.ts` against a real server and a real synced index: contract shape and kinds (doc/code), limit bounds count and score order, no-match empty, kind filter + invalid kind 400, missing q 400, data label present, no-token/wrong-token denied with no content disclosed.

## 3. MCP tool (mcp)

- [x] 3.1 `packages/devweft/src/mcp/index.ts`: `knowledge.search` in `TOOLS`; `handleToolCall` context gains optional `knowledge` seam; scope derived from the task's store row (unknown task or mismatched `projectId` argument refused with `ok: false`, no rows); read-only (no state change even for instruction-bearing snippets); kind/limit handling; structured content carries `{ projectId, source: 'data', results }`. `createMcpServer` and `createAttemptSocketServer` accept and forward the seam; the socket server accepts the new tool name. Tests in `mcp/knowledge-search.test.ts`: project rows returned (scenario: Search via MCP returns project results), cross-project term empty, missing scope rejected, shape/kinds, data label, injected instruction leaves task state unchanged, tools/list advertises the tool.
- [x] 3.2 Socket forwarding: stdio forwarder → attempt socket → tool result for `knowledge.search` with the correct capability, refused with a wrong one. Tests in `mcp/knowledge-search.test.ts` (socket harness mirroring `socket.test.ts`).

## 4. CLI command (cli)

- [x] 4.1 New `packages/devweft/src/cli/knowledge.ts`: `runKnowledgeCommand` (leader-pattern client seam), `search` subcommand only, `--project` required, query from positionals joined by spaces, `--kind`/`--limit` validated, loopback-only via `LoopbackClient`, sanitised human rendering, `--json` one object per line with `source: 'data'`, client exit codes passed through. Dispatch + usage line in `packages/devweft/src/cli/index.ts`.
- [x] 4.2 Tests in `cli/knowledge.test.ts`: rows rendered human and JSON from a stub client; missing `--project`/query/bad `--limit` are usage errors (exit 2, no connection); failure outcomes pass through; CLI against the real API server returns the same paths as the MCP tool for the same project and term (scenario: Search via CLI and UI returns the same rows — UI half deferred per design.md).

## 5. Fail-safe integration (serve + api)

- [x] 5.1 `cli/serve-knowledge.test.ts`: real `ServeHandler` + API server + synced index — search before first sync returns 200 empty (scenario: Search before first sync); corrupt `knowledge.db` bytes → search reports through the rebuild path, returns rebuilt rows, records `knowledge.index-rebuilt`, never another project's rows (scenario: Search after corruption triggers rebuild); unknown project → 200 empty, no crash.

## 6. Validation

- [x] 6.1 `npm run check` green (boundary check + full `node:test` suite: 841 tests, 840 pass, 1 skipped, 0 fail); paste the summary line in the report.
- [x] 6.2 `openspec validate m3-02-knowledge-search --strict` green ("Change 'm3-02-knowledge-search' is valid"); paste the line in the report.

## 7. Lead architect

- [x] Lead architect reviews, archives and updates status
