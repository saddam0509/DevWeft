# Tasks: M7-02b plugin intake API routes, serve handlers, and CLI (part B)

## 1. Specification

- [x] 1.1 Create change `m7-02b-plugin-intake-api`: `proposal.md` (DW-005,
  DW-012, DW-022, DW-023; ADR-034, ADR-024, ADR-017, ADR-018, ADR-022,
  ADR-033; GitHub #66), `design.md` (decisions + scenario map), this
  `tasks.md`; `skip_specs: true` (behaviour already approved in
  `openspec/specs/plugin-intake/spec.md`); verify with
  `openspec validate m7-02b-plugin-intake-api --strict`

## 2. Implementation (tests first, `node:test`, next to the code)

- [x] 2.1 `packages/devweft/src/cli/serve-plugins.test.ts`: plugin reads
  (read scope), add (local scope), approve with/without the full-network
  acknowledgement, refused principals (403, no writes), kind isolation over
  HTTP in both directions, revoke through an injected stub host
- [x] 2.2 `packages/devweft/src/cli/plugin.test.ts`: loopback CLI through a
  real in-process controller — add/list/show/approve/reject/revoke;
  `show` and `approve` print the approval description verbatim; approve of
  an origins plugin without `--acknowledge-full-network` exits non-zero
  with the disclosure text and no state change; no controller ⇒ exit 4
- [x] 2.3 `packages/devweft/src/api/api.ts`: plugin routes
  (`GET /v1/plugins`, `GET /v1/plugins/:id` read scope;
  `POST /v1/plugins`, `POST /v1/plugins/:id/commands` local scope as
  `command` delegates) + kind-filtered read shapes
- [x] 2.4 `packages/devweft/src/cli/serve.ts`: `handlePluginAdd` /
  `handlePluginCommand` with `requireHumanPrincipal` on every mutation,
  plugin-host ownership (lazy `createPluginHost`, injectable stub),
  `PluginIntakeError`/`SkillsError` envelope mapping
- [x] 2.5 `packages/devweft/src/cli/plugin.ts`: `runPluginCommand` over
  `LoopbackClient` (add|list|show|approve|reject|revoke; verbatim approval
  text; `--acknowledge-full-network` gate)
- [x] 2.6 `packages/devweft/src/cli/index.ts`: one dispatch case + one
  USAGE line for `plugin` (dispatch and USAGE only)

## 3. Checks

- [x] 3.1 `npx tsc --noEmit -p .` reports 0 errors across the touched files
- [x] 3.2 `npm run check` green (boundary check + full `node:test` suite):
  1393 pass / 0 fail / 4 skipped
- [x] 3.3 `openspec validate m7-02b-plugin-intake-api --strict` green

## 4. Integration

- [ ] 4.1 Lead architect reviews, archives and updates status
