# UX API contracts (ADR-041)

Shared contract for wave 9 and later. Backend workers implement these routes; UI and TUI workers code against them, using fixtures until the routes land. Every route is added to the route table in `packages/devweft/src/api/api.ts` with the scope shown. Admission, error envelopes (`{ error: { code, message } }`) and JSON conventions are unchanged. Changing a shape here requires the lead architect.

Times are ISO-8601 strings. Ids are opaque strings. Unknown values are `null`, never guessed.

## Discovery

`GET /v1/setup/discovery` (read) and `POST /v1/setup/discovery/refresh` (local) both return a `DiscoveryReport`.

```ts
interface DiscoveryReport {
  scannedAt: string;
  agents: Array<{
    id: 'opencode' | 'claude-code' | 'codex' | 'gemini-cli' | 'cursor-agent';
    name: string;
    installed: boolean;
    path: string | null;          // resolved executable; home shown as "~"
    version: string | null;
    signedIn: boolean | null;     // null when it cannot be told without a network call
    models: string[];             // provider/model ids the agent lists locally; [] when unknown
    plugins?: Array<{             // ADR-042; absent when not checked
      id: 'tokeneconomizer' | 'egm';
      installed: boolean | null;  // null when it cannot be told locally
      enabled: boolean | null;
      version: string | null;
    }>;
  }>;
  gateways: Array<{
    id: 'omniroute' | 'magpie';
    name: string;
    url: string | null;           // loopback only
    reachable: boolean;           // true for any HTTP answer, including 401/403
    authRequired?: boolean;       // true when it answered 401/403 to the model list
    models: string[];             // aliases or combos it exposes; [] when authRequired
  }>;
  localServers: Array<{
    id: 'ollama' | 'lmstudio';
    url: string | null;           // loopback only
    reachable: boolean;
    models: Array<{ id: string; sizeGb: number | null }>;
  }>;
  envKeys: Array<{ variable: string; provider: string }>; // names only, never values
  device: { cpuCores: number; memoryGb: number; gpu: string | null; recommendedWorkers: number };
}
```

## Provider connection test

`POST /v1/providers/:id/test` (local); body: `{ model?: string, keyId?: string }`.

```ts
interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number | null;
  detail: string;               // plain-language result or reason
  checkedAt: string;
}
```

It makes one minimal call and never stores the response content.

## Key vault

The secret is accepted only in POST bodies and is never returned.

| Route | Scope | Body | Returns |
|---|---|---|---|
| `GET /v1/vault/status` | read | | `{ backend: 'secret-service' \| 'keychain' \| 'dpapi' \| 'encrypted-file' \| 'unavailable', detail: string, locked: boolean }` |
| `GET /v1/vault/keys` | read | | `{ keys: VaultKey[] }` |
| `POST /v1/vault/keys` | local | `{ provider, label, account?, secret, expiresAt? }` | `{ key: VaultKey }` |
| `POST /v1/vault/keys/:id/commands` | local | `{ command: 'verify' \| 'rotate' \| 'set-reminder', secret?, remindAt? }` | `{ key: VaultKey, result?: ConnectionTestResult }` |
| `DELETE /v1/vault/keys/:id` | local | | `{ removed: true }` |
| `POST /v1/vault/export` | local | `{ passphrase }` | `{ file: string }` (base64 encrypted bundle) |
| `POST /v1/vault/import` | local | `{ file, passphrase }` | `{ imported: number, skipped: number }` |

```ts
interface VaultKey {
  id: string;
  provider: string;
  label: string;
  account: string | null;
  fingerprint: string;          // last 4 characters only, e.g. "…a9F2"
  createdAt: string;
  lastUsedAt: string | null;
  lastVerifiedAt: string | null;
  lastVerifiedOk: boolean | null;
  expiresAt: string | null;
  remindAt: string | null;
  usedBy: string[];             // role ids and recipe ids
}
```

## Reviewed overlay entries

`POST /v1/overlay/entries` (local); body: `{ entry: ReviewedOverlayEntry, confirmation: { reviewedBy: string, acknowledged: true, evidence: string } }`. It returns the stored entry. The route refuses without `acknowledged: true`, refuses gateway routes, and keeps the file owner-only. `GET /v1/overlay` (existing) lists the entries.

## Recipes

| Route | Scope | Returns |
|---|---|---|
| `GET /v1/recipes` | read | `{ recipes: RecipeSummary[] }` |
| `GET /v1/recipes/:id` | read | `{ recipe: Recipe }` |
| `POST /v1/recipes/:id/plan` | local | `{ plan: RecipePlan }` (dry run against this machine) |
| `POST /v1/recipes/:id/apply` | local | body `{ planId, confirmOverlay: boolean }` → `{ applied: RecipePlan }` |
| `POST /v1/recipes/import` | local | body `{ recipe }` → `{ recipe: RecipeSummary }` |

```ts
interface RecipeSummary { id: string; name: string; tagline: string; audience: 'student' | 'learner' | 'professional' | 'team'; costClass: 'free' | 'mixed' | 'paid'; evidenceDate: string; }
interface Recipe extends RecipeSummary {
  description: string;
  requires: Array<{ kind: 'agent' | 'gateway' | 'local-server' | 'key'; id: string; optional: boolean }>;
  config: Record<string, unknown>;            // config keys it sets (validated by the config schema)
  roles: RolesConfig;
  overlayEntries: Array<{ provider: string; model: string; access: string; claimedFree: boolean; evidence: string; evidenceUrl: string | null }>;
}
interface RecipePlan {
  planId: string;
  recipeId: string;
  changes: Array<{ kind: 'config' | 'roles' | 'overlay'; key: string; from: unknown; to: unknown }>;
  missing: Array<{ kind: string; id: string; fix: string }>;
  unverifiedFree: string[];                   // models that fall back to unknown = paid
}
```

## Roles

| Route | Scope | Returns |
|---|---|---|
| `GET /v1/roles` | read | `{ roles: RolesConfig }` |
| `PUT /v1/roles` | local | body `{ roles: RolesConfig }` → `{ roles: RolesConfig }` (validated) |
| `GET /v1/roles/preview` | read | `{ preview: RolesPreview }` |

```ts
type RoleId = 'architect' | 'planner' | 'coder' | 'reviewer' | 'tester' | 'docs';
interface RoleAssignment {
  role: RoleId;
  enabled: boolean;
  chain: string[];              // ordered provider/model ids, first = primary
  rules: { freeOnly: boolean; budgetCeiling: number | null; requireToolCalls: boolean };
}
interface RolesConfig { version: 1; assignments: RoleAssignment[] }
interface RolesPreview {
  computedAt: string;
  roles: Array<{
    role: RoleId;
    active: string | null;      // model that would run now
    reason: string;             // why it was chosen, or why none
    fallbacks: Array<{ model: string; eligible: boolean; reasons: string[] }>;
  }>;
}
```

The default `RolesConfig` reproduces today's behaviour: every role uses the ranked eligible candidates.

## Doctor

`GET /v1/doctor` (read) returns the `Platform.doctor()` report — the same
report `devweft doctor` renders. Read-only: it modifies no settings or files
and invents no checks beyond the platform registry. An absent seam answers
501; a failing seam answers 503 `doctor-unavailable`.

```ts
interface DoctorReport {
  supported: boolean;                 // false when the platform is unsupported (ADR-023)
  refusal?: string;                   // human-readable refusal reason when supported is false
  paths: { config: string; data: string; logs: string; cache: string };
  warnings: string[];
  checks: Array<{ id: string; status: 'ok' | 'warn' | 'fail'; detail: string }>;
  outboundDestinations: string[];     // registered destinations, sorted (ADR-035)
}
```

## Dashboard

`GET /v1/dashboard` (read):

```ts
interface Dashboard {
  agents: Array<{ taskId: string; title: string; model: string; role: RoleId | null; state: string; startedAt: string | null; attempt: number }>;
  taskCounts: Record<string, number>;          // by lifecycle state
  providers: Array<{ id: string; healthy: boolean | null; quotaUsedPct: number | null }>;
  recentEscalations: Array<{ taskId: string; at: string; reason: string }>;
  freeRuns: number;                            // attempts run on free-class models
  paidRuns: number;
  tokenEconomizer?: Array<{                    // ADR-042; read from `te status --json`, never estimated
    projectId: string;
    host: 'claude' | 'codex' | 'opencode';
    sessions: number;
    effectiveTokens: number;
    overheadTokens: number;                    // the plugin's own model calls
    factsInjected: number;
    nudges: number;
    toolpruneProposal: string[];               // proposed, never applied by DevWeft
  }>;
}
```

## Agent plugins (ADR-042)

```ts
// GET /v1/setup/plugins — plugin catalogue with per-agent install state (read scope)
interface AgentPluginOffer {
  id: 'tokeneconomizer' | 'egm';
  name: string;
  licence: 'MIT' | 'Apache-2.0';
  summary: string;                    // what it does, in one sentence
  changes: string[];                  // what installing changes on this machine, listed before consent
  agents: Array<{ agent: 'claude-code' | 'codex' | 'opencode'; installed: boolean | null; installable: boolean; reason: string | null }>;
}
// POST /v1/setup/plugins/:id/install  { agent, confirm: true }  (local scope, human principal only)
// → { ok: boolean; detail: string; commands: string[][] }  // argv arrays actually run, for the record
```

