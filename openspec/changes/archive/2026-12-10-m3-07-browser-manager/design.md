# Design: M3-07 browser manager core

Implements the living `browser-manager` spec (11 requirements, 25 scenarios) for the engine-independent core: the `BrowserEngine` port, a caller-supplied registry, capability routing, and honest outcomes. No engine adapter, no dependency, no network, no child process (OA-14 pending). Every scenario maps to a named test in `packages/devweft/src/browser/browser.test.ts` except the three deferred in D10.

## Decisions

### D1. Port shape: capability declaration, cost class, fidelity, binding

`BrowserEngine` (per ADR-026, ADR-023) is the port an adapter implements later:

```ts
export interface BrowserEngine {
  readonly id: string;
  readonly capabilities: ReadonlySet<BrowserCapability>;
  readonly costClass: EngineCostClass;   // 'light' | 'standard' | 'full'
  readonly fidelity: EngineFidelity;     // 'light' | 'full'
  readonly binding: string;              // must be loopback; refused otherwise (D6)
  newContext(taskId: string): BrowserContext;
}
```

`BrowserCapability` is the living spec's set verbatim: `dom`, `js`, `forms`, `routing`, `cookies`, `screenshot`, `pdf`, `layout`, `crossBrowser`. `costClass` orders selection: `light` < `standard` < `full`. `fidelity: 'full'` marks a real browser engine (Chromium/Firefox/WebKit class); `'light'` marks a DOM engine. The port declares capabilities only — it never executes JS, networks or processes in this core.

### D2. Registry is caller-supplied; selection is cheapest-qualifying

`createBrowserRegistry(engines)` validates each engine at construction (D6) and keeps caller order as the tiebreak. `select(needs)` returns the qualifying engine with the lowest cost class (registry order breaks ties), or `null`. A task's `needs` is a set of capabilities; an engine qualifies only if it declares **every** need (requirement: capability declaration — undeclared capability is never routed).

### D3. Visual and full-fidelity needs always require a full engine

`FULL_FIDELITY_CAPABILITIES = {screenshot, pdf, layout, crossBrowser}` plus the task-level `kind: 'visual' | 'e2e'` flag. Selection AND fallback refuse any engine with `fidelity !== 'full'` for these, even if it (incorrectly) declares the capability — the light engine is never used for visual/layout/PDF/E2E/cross-browser checks. Cross-browser additionally requires the `crossBrowser` capability, which only an optional full engine declares.

### D4. Result mapping to evidence: `unsupported` is a value, never a pass

`runCheck` returns a local `BrowserCheckOutcome`:

```ts
type BrowserCheckOutcome =
  | { status: 'passed'; engineId: string; evidence?: readonly string[] }
  | { status: 'failed'; engineId: string | null; reason: string }
  | { status: 'unsupported'; reason: string; offeredInstall: string | null };
```

Nothing qualifying → `unsupported` with a reason naming the missing capability (computed against the registry). `toEvidenceCheckResult(evidence, check, outcome)` maps 1:1 onto `EvidenceStore.checkResult` (imported only via `evidence/index.ts`): `passed` carries no reason, `failed`/`unsupported` always carry one — so a reasonless unsupported cannot be constructed and a pass cannot be faked through this path.

### D5. Fallback is DOM-only, logged, and never crosses fidelity

`runCheck(manager, task)`:
1. Select (D2/D3). None → `unsupported` (D4).
2. Acquire a **fresh context** for the task (D7), run the engine's check (`runDomCheck` / `runVisualCheck` on the context).
3. On error/crash: if the task is DOM-only (`kind: 'dom'`) and another qualifying engine exists, record `{type:'browser-fallback', from, to, reason}` in the manager's event log and rerun there. Visual/full-fidelity tasks never fall back (and never to a light engine).
4. Fallback exhausted, or crash with no fallback → `failed` with the crash/error as reason. A crash signal (context throws `EngineCrashError`) discards the context before any fallback (D7).

### D6. Binding refusal and loopback endpoints

`isLoopbackHost(host)` accepts `localhost`, `127.0.0.1`, `::1` (mirroring `gateway/omniroute.ts` `LOOPBACK_HOSTS`, verified in source). The registry constructor refuses any engine whose `binding` host is not loopback (`BrowserError`) — `0.0.0.0`, a LAN address or a hostname fail construction, so such an engine can never be selected or handed to a worker. `endpointFor(engine)` returns only the `127.0.0.1` URL; `acquire` returns `{engine, context, endpoint}` and the worker surface is exactly that endpoint string.

### D7. Per-task isolation: fresh context per attempt, deleted on release

Each `acquire(taskId)` calls the engine's `newContext(taskId)`; contexts are keyed by task id + a monotonic sequence in the manager, never shared between tasks. The fake-engine harness in tests models cookies/storage per context to prove B sees none of A's. `release(taskId)` deletes the context(s) (idempotent); a crashed context is discarded immediately and a later task gets a fresh one. Test credentials are out of band: the core accepts no credential fields at all (D11).

### D8. Origin allowlist enforced at the routing layer

`decideRoute(task, url)` classifies a request for the declared origins of the task: declared → `allow`; otherwise → `abort`. Provenance: `allowedOrigins` are the only origins declared for the task; a production origin is allowlisted only with `approval: 'explicit'` recorded on the task's origin declaration — without it the origin is **not** in the effective allowlist and requests abort. The manager exposes `routeRequest(context, url)` which consults `decideRoute` before delegating to the engine's `route` — an aborted request never reaches the engine (tests assert the fake engine saw nothing).

### D9. Detection without install: offer, agree, decline

`detect()` reports the registered engines (`{installed: string[]}`); an empty registry reports `"no engine installed"`. `runCheck` with nothing qualifying returns `unsupported` with `offeredInstall` set to the cheapest engine class that would satisfy the needs — the offer. `recordInstallDecision(taskId, 'declined'|'agreed', engineId)` closes the loop: declined → the check remains `unsupported`, nothing installed (the registry is caller-owned and this module has no install capability); agreed → only that engine is marked offered-for-install in the result, after which the caller registers it and the task can acquire it. The manager never downloads or installs anything — there is no install operation in the port.

### D10. Deferred scenarios (OA-14) — named here, tested at adapter task

Three living-spec scenarios are deferred to the engine-adapter task that follows OA-14 approval, because they assert properties of a real installed engine that the core cannot prove with fakes:

| Scenario | Why deferred | Where it lands |
|---|---|---|
| Visual check uses Chromium, not the light engine | Asserts the concrete product (Chromium through Playwright) is selected; the core proves the class rule (full-fidelity engine wins, light never used) with fakes | Adapter task after OA-14: Playwright Chromium adapter test |
| Engine listens on loopback only | Asserts a running real engine's sockets; the core proves binding refusal + loopback-only endpoint surface | Adapter task after OA-14: adapter socket test |
| User agrees to installation (then task can acquire it) | Installing is an adapter/owner action; the core proves the decision record and that acquisition succeeds once the caller registers the agreed engine | Adapter task after OA-14 |

All other 22 scenarios have named tests against fake engines. The requirement text is unchanged; `skip_specs: true` records that the living spec already states the behaviour.

### D11. Threat model (security-and-hardening)

Trust boundaries: engine implementations registered by the caller (untrusted until validated: binding, capability shape), task declarations (untrusted input: origins, needs, approvals), and results fed to evidence (validated by `checkResult`). Assets: worker isolation (cookies/storage), host network reachability (loopback-only), honest check outcomes (no false pass).

- **Info disclosure / isolation breach**: shared contexts would leak cookies between tasks → fresh context per attempt, deleted on release, zero credential fields in the port.
- **SSRF / egress**: a page under test POSTing off-allowlist → routing-layer abort before the engine sees it; production origins need recorded explicit approval.
- **Non-loopback exposure**: a misconfigured engine binding `0.0.0.0` → refused at registry construction; workers get only the `127.0.0.1` endpoint.
- **False pass (integrity)**: crash/error paths must never yield `passed` → explicit `failed`/`unsupported` outcomes; `toEvidenceCheckResult` delegates reason rules to `checkResult`, which refuses a reasonless non-pass.
- **Silent install / supply chain**: detection never installs; no dependency is added in this task (OA-14 gate).

### D12. Platform notes (ADR-023)

The core is platform-neutral: no processes, sockets or paths, so Linux/macOS/Windows behave identically. Adapters (later task) will differ per platform and must be verified per OS (capability claimed only where verified — D1/D2). Engine-reachability of the loopback endpoint is an adapter property (D10).

## Open questions settled

- **Where does fallback logging go?** An in-manager event log (`manager.events`), appended synchronously before rerun — the living spec requires "logged with its reason"; at serve wiring the architect can forward these to the store's event stream. No store access here (Store: none, ADR-017).
- **`kind` vs capability set for "DOM-only"?** Both: a task is DOM-only iff `kind: 'dom'` and needs ⊆ `{dom, js, forms}`. Anything touching the full-fidelity set or `kind: 'visual'|'e2e'` is never fallback-eligible.
- **Capability claimed only where verified** (scenario 2): the registry keeps a `verified` matrix `{engineId, os, capabilities}`; routing claims a capability only if declared **and** verified for the current platform (`process.platform`). Unverified-on-this-OS → not claimed (test injects the platform).
- **Cost tiebreak**: registry order (deterministic, caller-controlled).

- Architect review: the origin allowlist fails closed. A URL that cannot be parsed, or has an opaque origin (data:, blob:, file:, about:), never matches, even when declared verbatim (test added; it fails without the fix).
