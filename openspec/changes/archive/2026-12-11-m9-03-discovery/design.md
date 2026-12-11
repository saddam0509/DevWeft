# Design: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help

## Context and constraints

ADR-041 decision 5 requires local, read-only discovery (installed agent CLIs; loopback gateways and local servers; env-var **names** only; the device profile) and forbids internet contact except the explicit "Test connection" call. The wire shapes are fixed by `docs/architecture/UX-API-CONTRACTS.md`; admission, the error envelope and JSON conventions are unchanged (ADR-018). ADR-017 keeps `devweft serve` the only process opening the store, so discovery, the connection test and the dashboard run controller-side behind injected seams, and the CLI reaches them through `LoopbackClient`. Node 24 built-ins only; other modules are touched only through their `index.ts`; auth-file contents are never read; no credentials are stored or returned.

## 1. Discovery module (`src/discovery/`)

One module, four files following the existing device/accounts layout:

- `types.ts` — the contract shapes (`DiscoveryReport`, `DiscoveryAgent`, `DiscoveryGateway`, `DiscoveryLocalServer`, `DiscoveryEnvKey`, `DiscoveryDevice`, `ConnectionTestResult`) plus the injected ports below.
- `detect.ts` — the scanner. Pure orchestration over injected seams, so tests never spawn real CLIs or dial real ports.
- `test-connection.ts` — the one-call connection test over the same HTTP seam.
- `index.ts` — the port file. Exports types, `createDiscoveryService`, `createConnectionTester`, the provider/endpoint tables, and `knownEnvKeys`/`presentEnvKeys`.
- `detect.test.ts`, `test-connection.test.ts` — `node:test` suites next to the code.

### Injected seams

```ts
export interface CommandRunner {
  run(command: string, args: readonly string[], opts: { timeoutMs: number }): Promise<{ code: number; stdout: string; stderr: string } | null>;
}
export interface HttpProbe {
  getJson(url: string, opts: { timeoutMs: number; headers?: Record<string, string> }): Promise<{ status: number; body: unknown } | null>;
}
export interface DiscoveryServiceOptions {
  commandRunner: CommandRunner;      // required — discovery never spawns by default
  httpProbe: HttpProbe;              // required — discovery never dials by default
  env: Readonly<Record<string, string | undefined>>;
  homeDir: string;
  /** Existing-file check for locally provable sign-in; contents are never read. */
  fileExists(path: string): boolean;
  /** Device summary from the device module (cpuCores/memoryGb/gpu/recommendedWorkers). */
  device(): DiscoveryDevice;
  /** Gateway/local-server ports; defaults from the config keys below. */
  ports: { omniroute: number; magpie: number; ollama: number; lmstudio: number };
  now?: () => number;
}
```

`createDiscoveryService(options)` returns `{ scan(): Promise<DiscoveryReport>, refresh(): Promise<DiscoveryReport>, cached(): DiscoveryReport | null }`. `scan` runs a full pass and caches it; `cached` returns the last report without rescanning (the GET route); `refresh` rescans (the POST route). Concurrent scans share one in-flight promise. Seams are required constructor inputs: production wiring in `serve.ts` supplies the real argv-array runner and the loopback probe; tests inject fakes. The module itself never calls `execFile`, `spawn` or `fetch` directly — production adapters live in the same module (`createProcessCommandRunner`, `createLoopbackHttpProbe`) so the "localhost only, argv arrays, no shell" rules are testable at one seam.

### Agents

Fixed catalogue in contract order: `opencode` (OpenCode), `claude-code` (Claude Code), `codex` (Codex), `gemini-cli` (Gemini CLI), `cursor-agent` (Cursor Agent). For each: resolve the binary on PATH (argv-array `which`-equivalent through the runner seam — on Windows the runner tries the bare name and `where.exe`), then `--version` with a 5 s timeout. `installed` is true only when resolution succeeds; `path` is the resolved executable with the home prefix rendered as `~` (`/home/u/.local/bin/claude` → `~/.local/bin/claude`); `version` is the first line of `--version` output (trimmed, capped) or `null`. OpenCode models come from `opencode models` (20 s, local only): non-empty lines, capped count, `[]` on any failure. Other agents list no models locally through a documented command, so `[]`.

`signedIn` is `boolean | null`, true only when a sign-in artifact is locally provable by existence alone (contents never read):

| Agent | Provable artifact(s) under home |
|---|---|
| opencode | `<config>/opencode/auth.json` or `<data>/opencode/auth.json` |
| claude-code | `~/.claude.json` or `~/.claude/.credentials.json` |
| codex | `~/.codex/auth.json` |
| gemini-cli | `~/.gemini/oauth_creds.json` |
| cursor-agent | `~/.cursor/agent/auth.json` (best effort) |

Otherwise `null` — never a guess, never a network call. `name` is the display name above.

### Gateways and local servers (loopback only)

Probed at `http://127.0.0.1:<port>` with a 1.5 s timeout; the URL in the report is loopback-only by construction. Unreachable, slow, non-2xx or malformed ⇒ `reachable: false`, `models: []` — never a fabricated list.

| Id | Default port | Model-list read |
|---|---|---|
| omniroute | 20128 | `GET /v1/models` → `data[].id` |
| magpie | 3425 | `GET /v1/models` → `data[].id` |
| ollama | 11434 | `GET /api/tags` → `models[].name` (plus `size` bytes → `sizeGb`) |
| lmstudio | 1234 | `GET /v1/models` → `data[].id` |

Ports are configurable (design 4). `sizeGb` is `null` when the server states no size.

### Environment keys

`knownEnvKeys()` is the fixed table mapping variable name → provider label: `OPENAI_API_KEY`→openai, `ANTHROPIC_API_KEY`→anthropic, `GEMINI_API_KEY`→google, `GOOGLE_API_KEY`→google, `OPENROUTER_API_KEY`→openrouter, `GROQ_API_KEY`→groq, `MISTRAL_API_KEY`→mistral, `DEEPSEEK_API_KEY`→deepseek, `XAI_API_KEY`→xai, `COHERE_API_KEY`→cohere, `TOGETHER_API_KEY`→together, `FIREWORKS_API_KEY`→fireworks, `PERPLEXITY_API_KEY`→perplexity, `ANTHROPIC_AUTH_TOKEN`→anthropic, `OPENAI_BASE_URL` is **not** a key and is excluded. `presentEnvKeys(env)` returns `{variable, provider}` for each known variable present and non-empty in the controller's environment — names only, values never copied into the report. Deterministic table order.

### Device

The serve wiring passes a `device()` callback over the handler's existing `deviceSnapshot()` (live probe + `recommendWorkers`): `cpuCores` = profile cpu reading (0 when unknown), `memoryGb` = total RAM Mb ÷ 1024 (0 when unknown), `gpu` = first detected GPU model or `null`, `recommendedWorkers` = snapshot recommendation. The discovery module only consumes the callback (via `index.ts` of the device module at the wiring site, not inside discovery).

## 2. Connection test (`test-connection.ts`)

`createConnectionTester({ resolveKey, httpProbe, now })` returns `test({ providerId, model?, keyId? }): Promise<ConnectionTestResult>`.

Resolution order for the endpoint (loopback only):

1. Gateway/local-server ids (`omniroute`, `magpie`, `ollama`, `lmstudio`) → their configured loopback base URL from the discovery tables.
2. A configured `gatewayBaseUrl` (non-empty, loopback-validated by config) → gateway.
3. Otherwise → the provider's OpenAI-compatible base URL from a fixed documented table (`openai`, `anthropic`, `google`, `openrouter`, `groq`, `mistral`, `deepseek`, `xai`, `cohere`, `together`) — https endpoints, used only because the user explicitly pressed test.

The call is one `GET <base>/v1/models` (Ollama: `GET /api/tags`), 10 s timeout, `Authorization: Bearer <key>` when a key resolves — first from the injected vault seam (`keyId` → secret; absent seam/key ⇒ fall through), then from the known env var for that provider. The response body is discarded after the status/shape check; content is never stored, logged or returned. Outcomes:

- 2xx with a parseable model list ⇒ `{ ok: true, latencyMs, detail: "Connected to <id>; N model(s) listed." }`.
- 2xx but unparseable ⇒ `ok: false`, detail says the endpoint answered but no model list could be read.
- Non-2xx ⇒ `ok: false`, detail names the status (401/403 → "key rejected or missing").
- Unreachable/timeout ⇒ `ok: false`, `latencyMs: null`, detail names the reason class (refused / timeout / unreachable).
- No endpoint resolvable ⇒ `ok: false` without any network call.
- Unknown provider id ⇒ `ok: false` without any network call.

`checkedAt` is ISO-8601 from the injected clock. Detail strings are plain language and never contain the key or response content.

## 3. API routes (`api.ts`, pattern-matched to existing seams)

Four routes added to `ROUTES` with new kinds `discovery`, `discovery-refresh`, `dashboard`, `provider-test`, and four injected seams on `createApiServer` options (absent ⇒ 501, failing ⇒ 503, exactly like knowledge/device/quota):

```ts
export interface DiscoverySeam {
  report(): DiscoveryReport | null;                 // cached; null ⇒ scan lazily? no — see below
  scan(refresh: boolean): Promise<DiscoveryReport>; // cached or fresh per flag
}
export interface DashboardSeam {
  dashboard(): Promise<Dashboard>;
}
export interface ConnectionTestSeam {
  test(input: { providerId: string; model?: string; keyId?: string }): Promise<ConnectionTestResult>;
}
```

(`DiscoveryReport`/`Dashboard`/`ConnectionTestResult` are declared structurally in `api.ts`, mirroring `DeviceSeam`; serve maps the discovery module's types onto them.)

- `GET /v1/setup/discovery` (read): returns the cached report; on first call (no cache) it scans once. Never rescans an existing cache.
- `POST /v1/setup/discovery/refresh` (local): rescans and returns the fresh report.
- `GET /v1/dashboard` (read): the dashboard seam.
- `POST /v1/providers/:id/test` (local): parses `{ model?, keyId? }`, delegates, returns the result. Malformed body ⇒ 400 envelope. Unknown provider is a successful `ok: false` result, not an envelope error (the contract models failure as data).

Admission runs before every handler as everywhere (ADR-018); the local routes therefore never admit remote principals.

## 4. Config keys (ADR-031)

Four number keys in `KEY_SPECS`, each `minimum: 1`, `user-only` trust (they name loopback probe targets; a repository file must never redirect probing), defaults: `discoveryOmniroutePort` 20128, `discoveryMagpiePort` 3425, `discoveryOllamaPort` 11434, `discoveryLmstudioPort` 1234. Validation gains an integer-and-range rule for these keys (1–65535) in `valueIssue`, beside the existing `stallMinutes` integer rule. The published schema document is generated from `KEY_SPECS`, so it stays in sync automatically; existing schema tests read the spec list dynamically and keep passing. Serve reads them through `Config.get` and passes the ports into the discovery service.

## 5. Serve wiring (`cli/serve.ts`)

In `runServe`, after config load: build the discovery service with the real process runner (argv arrays, `execFile` no-shell, timeouts), the loopback HTTP probe (`node:http` to 127.0.0.1 only, redirect refused the way the gateway adapter refuses), `process.env`, `os.homedir()`, an existence-only `fileExists`, and a `device()` callback over `activeHandler.deviceSnapshot()`. Build the connection tester with an env-key resolver (known table) and no vault resolver yet (M9-01 wires one; the seam is typed now). Pass `discovery`, `dashboard` and `connectionTest` seams to `createApiServer`. No new store writes: discovery writes nothing; the dashboard reads the store.

## 6. Dashboard assembly (handler-side, read-only)

Built controller-side from existing reads — `store.listProjects()` + `store.listTasks(projectId)` per project, the supervision view, and `buildQuotaView` results:

- `agents`: one entry per running/leased task (status `leased` or `running`): `taskId`, `title` (task title or `""`), `model` and `role` from the current lease owner (`provider/model[/account]` ⇒ model = `provider/model`, role = `null` until the roles task M9-04 lands — never guessed), `state` = task status, `startedAt` = ISO of the attempt-launched event time for the current attempt or `null`, `attempt` = task attempt.
- `taskCounts`: counts across all projects by lifecycle state, keys sorted deterministically.
- `providers`: one row per stored account provider (sorted): `healthy` = `null` when signed out or no pause known false/true is provable — precisely: `null` when the account is signed out or remaining quota is unknown **and** no limit pause is active; `false` when a limit pause is active; `true` when signed in with no active pause. `quotaUsedPct`: `null` unless a quota reader reported a figure with a stated total — the quota view reports *remaining*, not used percent, so this stays `null` until a reader states both (never derived). Provider id = `accounts.provider`.
- `recentEscalations`: last 10 `supervision.escalated` events (newest first): `taskId` (event task or `""` when null — contract says string; use the event's taskId or empty string), `at` ISO, `reason` flattened exactly as `buildSupervisionView` does.
- `freeRuns`/`paidRuns`: count `attempt-launched` events whose lease owner names a `provider/model` priced by `priceClass` against the catalogue snapshot entry and any overlay row: `free` → freeRuns, `paid` → paidRuns, `unknown` → neither (unknown is never counted as free, ADR-021). Local-access models count free via `priceClass`'s local rule.

## 7. CLI (`cli/`)

- `cli/setup.ts`: `runSetupCommand({roots, args, json, host, port}, io)`. `detect` subcommand: GET `/v1/setup/discovery` through `LoopbackClient` (injected client seam for tests, same shape as `DeviceApiClient`). `--refresh` POSTs the refresh route. Human output: readable sections (agents with installed/version/signedIn/models, gateways, local servers, env key names, device) with all values sanitised via `render.ts`. `--json` emits the report object verbatim, one line.
- `cli/providers.ts`: `runProvidersCommand(...)`. `test <id> [--model m] [--key <id>]`: POST `/v1/providers/<id>/test`. Human output prints `ok`/fail plus detail and latency; `--json` emits the result object. Exit 0 when `ok`, 1 when the test ran and failed (envelope errors map through the client normally). A missing id or unknown flag is a usage error (2) before connecting.
- `cli/index.ts`: dispatch `setup` and `providers`; add both to `USAGE`; fix help (design 8). `cli/index.ts` stays the only place printing help.

## 8. Per-command help fix

Replace the unconditional global-help append (current lines 279–282) with a `COMMAND_USAGE` record mapping every top-level command to its own usage line(s), mirroring the existing `subUsage` strings. `devweft <cmd> --help`, `devweft <cmd> -h` and `devweft help <cmd>` print `Usage: devweft <cmd> …\n\nExit codes:\n<table>` to stdout, exit 0, and nothing else. `help` with an unknown target falls back to the global usage (exit 0). `devweft --help` (no command) still prints the global `USAGE`. The record covers every command in the dispatch switch plus `setup` and `providers`, so the table-driven test can iterate the same list. Subcommand help (`devweft task --help`) is covered by the same path; deeper subcommand flags keep their existing `subUsage` on error.

## 9. Tests (failing-first, `node:test` next to code)

1. `discovery/detect.test.ts` — injected runner + loopback fake HTTP servers (in-test `node:http` servers on ephemeral ports serving Ollama `/api/tags`, OmniRoute/Magpie `/v1/models`): installed/absent agents, version parse, `~` path rendering, OpenCode models, signedIn true only with the auth artifact present (and contents never read — the fake `fileExists` records paths), unreachable and slow (never-responding) servers ⇒ `reachable: false`, env names present with values absent from the serialized report, caching (GET logic: second `scan(false)` reuses), refresh rescans, concurrent scans coalesce.
2. `discovery/test-connection.test.ts` — fake servers: 2xx ok (latency number, checkedAt shape), 401 → "key rejected", non-2xx, unreachable (connection refused on a closed loopback port), timeout, unknown provider (no call made — probe records zero calls), env key used when no `keyId`, vault seam key preferred, response content never present in the result.
3. `api/` route tests (new `discovery-route.test.ts` beside existing route tests): discovery GET returns cached report, refresh POST rescans, dashboard shape from a seeded store (tasks across states, accounts, an escalation event, free/paid attempt events), provider-test route delegates and validates body, absent seams ⇒ 501, unauthenticated ⇒ 401.
4. `cli/setup.test.ts` / `cli/providers.test.ts` — injected client: human and `--json` rendering, unreachable ⇒ exit 4, usage errors before connecting (mirroring `device.test.ts`).
5. `cli/cli.test.ts` addition (or a new `cli/help.test.ts` if cleaner): table-driven over every command — `--help`, `-h`, and `help <cmd>` each print only that command's usage (assert the global `Commands:` listing is absent and the command's own line present), exit 0. This test fails before the fix (global help appended).
6. `config/discovery-ports.test.ts` — defaults, user-file override, project-file ignored (user-only), out-of-range rejected naming file and key, schema document contains the four keys.

Gates: `npm run check` green (also with `CI=true`), `npx tsc --noEmit -p .` zero errors, `openspec validate m9-03-discovery --strict` green. No test pins a schema version (use `LATEST_SCHEMA_VERSION` where a store is opened). Tests make no non-loopback network calls and install nothing.

## Platform differences

Path resolution differs (`which` vs `where.exe` via the runner seam — production runner tries both); home rendering uses the injected `homeDir` so Windows paths render with `~` the same way. Loopback probing is identical on Linux/macOS/Windows. Auth-artifact locations use the same relative layout on all platforms (under home / XDG config/data dirs for OpenCode, where XDG env overrides absolute bases when set).

## Risks and mitigations

- **Stale cache**: GET serves the last scan; only an explicit refresh rescans (contract behaviour, documented in the report's `scannedAt`).
- **Probe cost**: 4 loopback probes at 1.5 s, parallel; agents at 5 s parallel — bounded well under the route's client timeout concerns.
- **False signedIn**: existence-only proof; documented as "cannot be told" (`null`) everywhere else.
- **Credential leak**: keys are read only for the explicit test call, sent only to the resolved endpoint, never stored, logged, or returned; `detail` strings are fixed templates.

## Correction 1 addendum (architect review, 2026-12-11)

Real-machine verification found an OmniRoute install serving on `127.0.0.1:8080` reported unreachable because discovery probed only the documented port. Gateways/local servers are therefore also discovered from the providers OpenCode is configured with:

- The scanner reads OpenCode's config (`opencode.jsonc`, then `opencode.json`, under `$XDG_CONFIG_HOME/opencode/` or `~/.config/opencode/`; JSONC comments tolerated) through the injected `readFile` seam. It extracts ONLY each provider's id, name and `options.baseURL` (or `baseURL`); `apiKey`, `headers` and every other field are dropped at parse time and never reach the report.
- A provider whose id or name contains `omniroute`/`magpie` (case-insensitive) becomes that gateway's candidate URL; a loopback baseURL on the configured Ollama/LM Studio port maps to that server. Candidates are loopback-normalized (`localhost`/`::1` → `127.0.0.1`, trailing `/v1`/`/api` stripped, userinfo dropped); non-loopback baseURLs are never probed and never reported.
- Probing tries the discovered candidate first, then the configured-port base; the report `url` is the endpoint that answered. The connection tester applies the same precedence for loopback ids (serve reads OpenCode's config once for it).
- CLI human output summarises agent models by provider prefix ("44 models · omniroute 27 · … · (--json for the full list)"); gateways/servers print counts. `--json` keeps the full arrays.

## Correction 2 addendum (architect review, 2026-12-11)

The updated UX contract defines `reachable` as any HTTP answer. Discovery therefore treats HTTP 401/403 from a gateway/local-server model-list probe as reachable with `authRequired: true`, the answering URL (including a config-discovered non-default endpoint) and `models: []`; only connection refusal or timeout is unreachable. CLI human output prints `reachable at <url> · needs a key to list models (devweft key add <id>)` for that case, and `providers test` appends the same key hint to its existing 401/403 message.

## Architect review (2026-12-11)

Two correction rounds. Real runs on the owner's machine: discovery found OpenCode v2.4.4 (44 models), Claude Code and Codex (signed in), Cursor and Ollama in about 0.6 s; Gemini CLI correctly not installed. Correction 1 learned gateway endpoints from OpenCode's configured providers (only id, name and baseURL are read; loopback only); correction 2 made any HTTP answer reachable, so the owner's OmniRoute on 127.0.0.1:8080 shows "reachable · needs a key to list models". Leak check: the two API keys in the owner's OpenCode config appear nowhere in the human or JSON output, the controller log or the data root. Integration: merged with M9-04 roles (conflicts in api.ts, api/index.ts, serve.ts and config/schema.ts resolved by keeping both sides) and added `roles` to the per-command help table and its test. Reran: `tsc` 0; lint 0; `npm run check` (CI=true) 1708 pass / 0 fail / 22 skipped; `openspec validate --strict` valid. Removed three unused imports flagged by lint.
