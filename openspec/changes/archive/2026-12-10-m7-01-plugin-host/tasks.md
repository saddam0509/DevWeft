# Tasks: M7-01 plugin host core

## 1. Specification

- [x] 1.1 Create change `m7-01-plugin-host`: `proposal.md` (DW-005, DW-012,
  DW-022, DW-023; ADR-034, ADR-022, ADR-024, ADR-033, ADR-018, ADR-017;
  GitHub #54), `design.md` (shared contracts verbatim + scenario mapping +
  deferrals), this `tasks.md`; `skip_specs: true` (behaviour already approved
  in `openspec/specs/plugin-host/spec.md`); verify with
  `openspec validate m7-01-plugin-host --strict`

## 2. Implementation (tests first, `node:test`, next to the code)

- [x] 2.1 `packages/devweft/src/plugins/manifest.ts` +
  `packages/devweft/src/plugins/manifest.test.ts`: manifest schema validation
  (every required field, port enum, capabilities paths/origins/limits),
  Kind 1 data-only, protocol major parse/refusal incl. supported-minor pass
- [x] 2.2 `packages/devweft/src/plugins/index.ts`: port types, constants
  (`SUPPORTED_PROTOCOL_MAJOR`, plugin ports, error codes incl. `-32000`),
  `PluginHostError`; other modules import only this file
- [x] 2.3 `packages/devweft/src/plugins/host.ts`: start only through
  `SandboxBackend.run()` (`sandbox/index.ts`), env always `{}`, declared
  paths/origins/limits mapped to `SandboxSpec`, Windows L0 "reduced
  isolation", L1-unavailable refusal + explicit L0 opt-in, no silent fallback
- [x] 2.4 `packages/devweft/src/plugins/host.ts`: stdio JSON-RPC 2.0 client —
  `<port>.<operation>` methods, id correlation, error-code allowlist;
  MCP `tools/list`/`tools/call` for tool-surface ports (`KnowledgeIndex`);
  crash/timeout/malformed-JSON-RPC → terminate + `failed` + port unavailable;
  all output through the shared redactor (`log/index.ts`)
- [x] 2.5 `packages/devweft/src/plugins/fixture-plugin.ts` +
  `packages/devweft/src/plugins/host.test.ts`: tiny fixture plugin (echo,
  env-echo, crash, hang, malformed, secret output) run through a fake
  `SandboxBackend` and the real backend (`createSandboxBackend()`); named test
  per living-spec scenario (see design.md mapping); no network

## 3. Checks

- [x] 3.1 `npm run check` green (boundary check + full `node:test` suite)
- [x] 3.2 `openspec validate m7-01-plugin-host --strict` green
- [x] 3.3 Confirm only allowed files changed: `packages/devweft/src/plugins/**`
  (new) and `openspec/changes/m7-01-plugin-host/**`; verify with
  `git status --porcelain` (only those two untracked trees)

## 4. Integration

- [x] 4.1 Lead architect reviews, archives and updates status
