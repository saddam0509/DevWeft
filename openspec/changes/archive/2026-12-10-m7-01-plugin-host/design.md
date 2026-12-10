# Design: M7-01 plugin host core

Implements the living spec `openspec/specs/plugin-host/spec.md` (DW-005;
ADR-034). Confirmed contracts copied verbatim below; mechanics settled here.

## Shared contracts (verbatim from proposal.md / archived design)

- The manifest `devweft-plugin.json`: `{ name, version, licence, port: SkillScanner|KnowledgeIndex|BrowserEngine|Gateway, protocol: "1.x", entry: string[], capabilities: { paths: { read: string[], write: string[] }, origins: string[], maxMemoryMb, maxTimeMs } }`.
- The JSON-RPC envelope: requests `{ jsonrpc: "2.0", id, method: "<port>.<operation>", params }`, and error codes `-32600..-32603` plus `-32000 capability-denied`.
- Plugin states: `quarantined | approved | running | stopped | failed | revoked`.

## Context

- `SandboxBackend` (`packages/devweft/src/sandbox/index.ts`) is the only
  process-start path: `levels()`, `run(spec, level)`, handles expose
  `pid`/`stdout`/`stderr`/`stdin`/`exit`/`stop()`/`detail`; the backend probes
  levels honestly and never falls back silently (`sandbox-unavailable` exit).
  L0 spawns with `env` exactly equal to the spec map (cleared), paths advisory;
  L1 (bubblewrap) clears env, binds only declared paths, `--unshare-net` when
  `network: false`.
- `mcp/index.ts` owns the MCP envelope shapes (`initialize`, `tools/list`,
  `tools/call`, `toolResult` → `{content:[{type:'text',text}], isError,
  structuredContent?}`); the arch `knowledge.search` tool is the named tool
  surface for `KnowledgeIndex` (capability `knowledge-search`).
- `log/index.ts` `createRedactor()`/`Redactor.redact(text)` is the one shared
  redactor (ADR-033): registered secrets → `[REDACTED:secret]`, built-in shapes
  → `[REDACTED:<kind>]`.
- `execution/index.ts` shows the established pattern: read a handle's stdout
  line-by-line, redact each line before logging.

## Goals / Non-Goals

**Goals:** a self-contained `plugins/` module implementing every living-spec
scenario that is reachable without intake/approval or a specific engine;
testable with a fake `SandboxBackend` and with the real backend running a tiny
fixture plugin; fail-closed on every error path.

**Non-Goals:** intake/approval/store persistence (later task); CLI/API wiring;
`packages/plugin-api`; defining `BrowserEngine`/`Gateway` operations (still
open questions in the archived 2026-12-09 design — not invented here). No
in-process plugin code ever (ADR-034, REVERSED only by a future ADR).

## Decisions

- **Module shape.** `plugins/index.ts` (port: types, constants, errors) +
  `plugins/manifest.ts` (schema validation + protocol check) +
  `plugins/host.ts` (host, stdio JSON-RPC / MCP client). Other modules import
  only `index.ts` (ADR-029; `scripts/check-boundaries.ts`). No store import.
- **Validation before use.** `validateManifest(input: unknown)` returns a
  discriminated result (`ok` + typed `PluginManifest`, or `ok:false` +
  `issues[]` with dotted paths). Required: `name` (non-empty, no whitespace),
  `version` (semver `x.y.z`), `licence` (non-empty string), `port` ∈
  `SkillScanner|KnowledgeIndex|BrowserEngine|Gateway`, `protocol` (`"1.x"` —
  see below), `entry` (non-empty `string[]`, first element non-empty),
  `capabilities.paths.read/write` (`string[]`; absolute paths or `-`-prefixed
  relative patterns — decided: must be absolute when present, rejecting `..`
  traversal and empty entries), `capabilities.origins` (`string[]` of valid
  URLs, http/https/ws/wss only, no wildcards), `capabilities.maxMemoryMb`
  (positive integer ≤ 65536), `capabilities.maxTimeMs` (positive integer).
  Unknown top-level fields are rejected (fail-closed schema). `kind` is
  optional: `"manifest"` → Kind 1 (no code, `entry` ignored); anything else
  (incl. absent) is treated as Kind 2 by default — an approved manifest from
  the later intake task always carries the full `devweft-plugin.json` shape.
- **Protocol refusal.** `parseProtocolMajor(protocol)` extracts the major from
  `"1.x"`/`"1.1"`/`"1.2.3"`; `checkProtocol(manifest)` fails when the major ≠
  `SUPPORTED_PROTOCOL_MAJOR` (`1`) or the string is unparseable. Refusal
  happens before any `backend.run()` call; plugin is not marked running.
- **Start sequence (`startPlugin`).** 1) validate manifest → fail: typed
  `PluginHostError` (`MANIFEST_INVALID`), no process. 2) protocol check → fail
  `UNSUPPORTED_PROTOCOL`. 3) Kind 1 → return a handle in state `approved`
  (data only; `call()` rejects `KIND1_NO_PROCESS`). 4) Kind 2 → resolve level:
  `platform === 'win32'` → L0 (label `REDUCED_ISOLATION_LABEL`, never L1);
  otherwise consult `backend.levels()` for L1 availability: L1 available → L1;
  L1 unavailable → fail `SANDBOX_UNAVAILABLE` **before** starting (unless
  `opts.allowL0OptIn && opts.l0Digest` matches the approved digest recorded by
  the caller at approval → L0 labelled reduced isolation). Never silent
  fallback. 5) build `SandboxSpec { command: entry[0], args: entry[1..],
  env: {}, readOnlyPaths, writablePaths, network: origins.length > 0,
  limits: { memoryMaxBytes: maxMemoryMb*1024*1024, cpuSeconds:
  ceil(maxTimeMs/1000) }, cwd: undefined }` and `backend.run(spec, level)`.
  Env is **always** `{}` — no secret, bearer token, session token or store
  handle can enter; there is no parameter to add one. If the handle exits
  `sandbox-unavailable` → fail `SANDBOX_UNAVAILABLE`, port unavailable.
- **Stdio JSON-RPC client.** Line-delimited `JSON.stringify` frames over
  `handle.stdin`/`handle.stdout`. `call(operation, params)` builds
  `{jsonrpc:'2.0', id:<monotonic>, method:'<port>.<operation>', params}`,
  tracks the pending call by id, races the reply against `maxTimeMs`. Reply
  validation: JSON-parseable, `jsonrpc === '2.0'`, matching `id`, exactly one
  of `result`/`error`, error `code` ∈ `{-32600..-32603, -32000}` (other codes
  → malformed). Any malformed line, EOF/crash before reply, or timeout →
  `failPlugin(reason)`: mark `failed`, `handle.stop()`, port unavailable,
  pending/future calls reject `PLUGIN_FAILED`/`PLUGIN_TIMEOUT`. No retry, no
  substitution. `stop()` → state `stopped`, process terminated.
- **MCP tool surfaces.** When `port === 'KnowledgeIndex'`, `callTool(name,
  args)` sends MCP `tools/call` (`{name, arguments}`) as the JSON-RPC request
  (method name stays `KnowledgeIndex.tools/call` per the envelope rule; the
  MCP payload is the params). `listTools()` sends `tools/list`. The result is
  validated to the `toolResult` shape (`content[]`, `isError`,
  `structuredContent?`); the first text content is returned redacted.
  `knowledge.search` is the capability named in the spec; the host does not
  hard-code tool names — the plugin (approved manifest) declares its surface.
- **Redaction on egress.** Every plugin output (normal `call` results and MCP
  tool text/structured content) passes through the injected `Redactor`
  (default `createRedactor()`) before return. Non-string result values are
  `JSON.stringify`d, redacted, then re-parsed when valid JSON (fallback:
  return the redacted string). Clean output passes unchanged
  (`[REDACTED:*]` only replaces matches).
- **Port availability.** `portStatus(port)` → `{ available, plugin?, reason?,
  state }`. A failed or never-started plugin makes its port unavailable with
  the recorded reason; one plugin per port in this task (a later task may
  register several).
- **Kind 1 manifests** are validated data only (`registerManifest(manifest)`):
  returns `{kind:'manifest'}` with no `SandboxSpec` built and no process
  started; invalid → same `MANIFEST_INVALID` rejection, nothing registered.
- **Windows labelling.** `levelFor()` returns `{level:'L0', label:'L0
  (reduced isolation)'}` on `win32` (constant `REDUCED_ISOLATION_LABEL` reused
  from the sandbox module); the label is read from the sandbox handle at start
  so UI/approval always shows it. Tested with an injected fake platform —
  this host runs on Linux in CI.

## Scenario mapping (living spec → test or deferral)

| Living-spec scenario | Coverage |
|---|---|
| Kind 1 manifest is data only | `manifest.test.ts` + `host.test.ts`: valid Kind 1 accepted, no `run()` call |
| Kind 2 plugin runs as a separate process | real-backend test spawning the fixture plugin via `createSandboxBackend()` |
| Kind 1 manifest failing schema validation is rejected | `manifest.test.ts` |
| Manifest with a missing field or invalid port is rejected | `manifest.test.ts` (licence missing; port outside the four) |
| Unsupported major version | `manifest.test.ts` + host refuses before `run()` |
| Supported major with a different minor | `manifest.test.ts` (`1.1` passes) |
| Well-formed request is answered under its id | fixture plugin round-trip (fake + real backend) |
| Tool-surface port uses MCP | `KnowledgeIndex` MCP `tools/list`/`tools/call` against the fake backend |
| No secret reaches the plugin | captured `SandboxSpec.env` deep-equals `{}`; fixture echoes its env |
| Plugin has no store access | design note: no store import/handle exists in this module (boundary check); fake-backend test asserts no store-shaped field is ever passed |
| Undeclared path access is denied | **deferred to the real L1 sandbox** (bubblewrap bind set = declared paths only; assert the spec handed to `run()`). Real L0 paths are advisory by definition (sandbox detail string) — asserted as spec shape, not OS denial |
| Undeclared network origin is denied | **deferred likewise**: `network: false` when no origins are declared (→ `--unshare-net` at L1); when origins are declared the host cannot do per-origin filtering (sandbox has no origin concept) — spec passes `network: true` only then. Noted as a sandbox capability gap for the architect |
| Declared access succeeds | fixture reads its declared read path (real backend, L0/L1 if available) |
| Native Windows shows the reduced-isolation label | injected-platform test: `win32` → L0 + `reduced isolation` label |
| Linux/macOS run plugins at L1 where available | fake backend reporting L1 available → host requests L1 |
| L1 unavailable on Linux: not started, L0 offered with label | fake backend: L1 unavailable → `SANDBOX_UNAVAILABLE`, no `run()`; opt-in path starts L0 labelled |
| Explicit local opt-in runs the plugin at L0 | fake backend: opt-in + matching digest → L0 start; without opt-in → refused |
| Plugin crash | fixture exits mid-call → `failed`, port unavailable |
| Plugin exceeds its time limit | fixture never replies → timeout, terminated, `failed` |
| Malformed JSON-RPC | fixture emits garbage/mismatched id → terminated, `failed`, nothing delivered |
| Secret-bearing output is redacted | fixture returns a registered secret + token shape → `[REDACTED:*]` |
| Clean output passes unchanged | fixture returns clean text → unchanged |

Deferred items name their owner: OS-level path/origin denial belongs to the
`worker-sandbox` capability (bubblewrap), intake/approval to the later
plugin-intake task, Windows execution to native-Windows verification (this
host is Linux-only in CI; the label logic is platform-injected and tested).

## Open questions (not invented here)

- `BrowserEngine` and `Gateway` operation lists (carried over from the
  archived design; follow-up specs).
- Per-origin network filtering inside the sandbox (sandbox exposes only the
  boolean `network` flag today).
- How `maxTimeMs` interacts with long-running MCP tool calls (single-call
  timeout assumed for this task).

## Architect review (2026-12-10)

Accepted as written. Plugins run only as sandboxed processes through the existing sandbox backend with an empty environment, declared read/write paths and memory/CPU limits; kind-1 manifests are data only; manifest paths must be absolute without `..`. Follow-up for plugin intake: the sandbox has only a boolean network flag, so a plugin declaring any origin gets full network; intake must show this to the owner (or refuse such plugins) until per-origin filtering exists.
