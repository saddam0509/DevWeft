# Design: Configuration module (M1-03b)

## Context

See proposal.md for motivation. ADR-031 and the living `configuration` spec fix the behaviour; the archived change `2026-12-09-config-platform-logging` fixed the shared `Config.get`/`Config.explain` contract and left three M1 mechanics open (its Open Questions 1, 2 and 11, quoted below where each is settled). This design records how this change builds the module in `packages/devweft/src/config/` under ADR-029: module `index.ts` is the port, Node built-ins only, erasable TypeScript, relative imports with `.ts`.

## Goals / Non-Goals

**Goals:**

- Every `configuration` requirement scenario that does not need the CLI or the web UI is covered by a test in this module.
- Mechanical tighten-only enforcement: the published schema declares the wider direction of every trust setting, so widening detection needs no per-project judgement.
- Fail closed: invalid files, unknown keys, secrets and widening values never silently apply.

**Non-Goals:**

- `devweft config` CLI commands and rendering (M1-11), web UI (M5), platform path resolution (paths are parameters; M1-11 wires them).
- The widening-approval store and approval flow: this module computes the (project, hash) binding and consults an injected approver; recording approvals is owned by the store module.
- Any `events` rows (task-lifecycle capability; not produced here).

## Decisions

### D1. Published schema identifier (settles archived OQ11)

Both files declare `"$schema": "urn:devweft:schema:config:v1"`. It is a stable identifier only — nothing fetches it (no network calls; ADR-035). It identifies the v1 inventory in D3; a future inventory change publishes `v2` and validators accept only a recognised identifier, so a file written for another version fails closed with a `schema-mismatch` error naming the file instead of being half-read.

Alternative considered: a repo-relative path or no identifier. Rejected: ADR-031 requires a published JSON Schema, and editors need a stable URI for autocompletion (the archived OQ11 rationale).

### D2. Hand-written validator over a declared key inventory (ADR-031)

No JSON-Schema dependency (ADR-028; the task forbids packages). `packages/devweft/src/config/schema.ts` declares, per key: name, kind (`string|number|boolean|string-enum|string[]`), optional enum values, optional bounds (e.g. budget ceiling ≥ 0), the built-in default, `trust` direction when the key is a trust setting (`set-subset`, `max-number`, `order`), and the order list for ordered keys. The published JSON Schema document is generated from this single declaration (`configSchemaDocument()`), so the code and the published schema cannot drift. The validator walks the parsed file and reports `{ file, key, code, message }` errors for: missing/wrong `$schema`, unknown keys (including denied secret/remote/runtime keys, reported as `forbidden-key`), and invalid values (type, enum, bounds, array item type, non-object top level, unparseable JSON). A key is rejected rather than dropped even when its value happens to be plausible, so a typo such as `budget_celing` fails loudly (archived design D3).

Denial is structural, not a blocklist: the schema declares `additionalProperties: false` and only M1 keys are known, so any secret, token, remote-access, pairing or runtime-state key (`token`, `password`, `apiKey`, `remoteAccess`, `pairing`, `taskStatus`, `lease`, …) is an unknown key and is rejected. The scenarios name these classes; tests pin representative keys of each class.

Alternative considered: a denylist of forbidden key names plus permissive unknown keys. Rejected: new secret-ish keys would slip through silently, violating fail-closed.

### D3. Trust-setting inventory and wider directions (settles archived OQ2)

The v1 inventory is exactly the trust classes the archived design enumerated (runners, egress, budgets incl. per-account spend policy, approval tiers) plus the `preset`/`learning` keys the learning-support spec hangs on configuration. Wider direction per key, declared in the schema:

| Key | Kind | Default | Trust direction (wider = …) |
|---|---|---|---|
| `allowedRunners` | string[] | `[]` | `set-subset`: a superset of the user set is wider |
| `egressAllowlist` | string[] | `[]` | `set-subset`: a superset of the user list is wider |
| `budgetCeiling` | number ≥ 0 | `0` | `max-number`: a higher ceiling is wider |
| `approvalMode` | enum `auto`<`manual` | `manual` | `order`: `auto` is wider than `manual` |
| `spendPolicy` | enum `budget`<`free-only` | `free-only` | `order`: `budget` is wider than `free-only` |
| `preset` | enum `student`<`standard` | `standard` | `order`: `standard` is wider than `student` for spend (learning-support spec); widening is also reported on `preset` itself, and `preset` does not expand into other keys in v1 (see D6) |
| `learning` | boolean | `false` | non-trust (easily reversible user preference) |

Non-trust keys in v1: `testCommand` (string, default `""`). Every other M1 setting joins the inventory by amending this change's schema declaration; until then it is an unknown key and fails closed, which is the safe behaviour the archived design required.

Note on defaults: `budgetCeiling` default `0` means "no project/user ceiling set" only in the sense that no positive budget is granted by default; this module does not enforce amounts (scheduler-owned, provider-eligibility spec), it only resolves and tightens values. `spendPolicy` default `free-only` matches DW-023 fail-closed and the student preset scenario.

### D4. Resolution and the tighten-only rule (ADR-031)

`loadConfig({ userFile, projectFile?, projectId })` reads and validates both files (absent user file = empty layer; absent project file = no project layer, never an error). For each key, the effective value is decided in order:

1. Flag (one invocation): wins outright; `explain` source `flag`.
2. Project value, when present:
   - non-trust key → project value wins, source `project`.
   - trust key tightening or equal to the user-layer value (user file value, else default) → project value wins, source `project`.
   - trust key wider than the user-layer value → ignored unless approved (D5). When ignored, the user-layer value is effective (source `user` or `default`) and `explain(key).ignoredWidening` reports `{ key, userValue, projectValue, hash }`.
3. User value → source `user`; else built-in default → source `default`.

Comparison baseline is the user-layer value (user file or default), per ADR-031 ("relative to the user file", archived design D2). A project value that only narrows the default (no user file) is therefore accepted; one that widens the default is ignored and reported. Sets compare by membership (order-insensitive, duplicates collapsed for comparison and hash; the project's order is preserved in its reported value). Numbers compare numerically. Ordered enums compare by index in the declared order.

### D5. Widening approval binding (settles archived OQ1, config side)

The approval lives in the main store (ADR-031), outside this module. This module owns the binding computation: `wideningHash` is the SHA-256 hex (Node `node:crypto`) of the canonical JSON of the widening entries — an object mapping each widening key to its project value, keys sorted. `loadConfig` accepts an injected `isWideningApproved?(projectId, hash): boolean`; when it returns true for the computed hash, every reported widening takes effect (source `project`, and `explain` still reports the widening with `approved: true` for audit). Any change to a widening value changes the hash, so approval asks again (spec scenario). The binding includes the project id, so approval for project A never applies to project B. The store module later persists `(projectId, hash)` rows and provides the approver; this module never writes approvals and never contacts the store (module boundaries: config imports nothing from other modules).

### D6. Presets do not expand in v1

The learning-support spec's preset scenarios describe preset application by the learning layer; in v1 `preset` is an ordinary resolved key and does not expand into `spendPolicy`/`learning` inside this module. The tighten-only behaviour the spec scenarios need still holds mechanically for `preset` itself (D3) and for `spendPolicy` set directly. Expanding presets is deferred to the learning-support implementation, which will write ordinary keys through `setConfigValue` and inherit the same checks. This is recorded here rather than silently assumed.

### D7. Validate-before-write writers (ADR-031)

`setConfigValue(file, key, value)` and `unsetConfigValue(file, key)` are the only writers. Each: reads the target file (absent file = `{}` base, except `$schema` is always written), builds the candidate object, validates the candidate with the same validator (file label from the path's basename, e.g. `config.json`), and only on success writes `JSON.stringify(candidate, null, 2) + "\n"` (creating parent directories). On validation failure the file is untouched — the write is the last step, so a rejected write leaves the target byte-identical (spec scenario). `config.json` carries no secret keys by construction: unknown/secret keys are rejected before writing. Writers do not themselves apply the tighten-only rule — that is a resolution-time check on load (a project file may legitimately be written with a widening value; it simply does not take effect until approved). The web-UI-bypass scenarios are therefore satisfied by construction: every surface loads through `loadConfig` and writes through these writers.

### D8. Public port shape

`packages/devweft/src/config/index.ts` exports only what other modules need: `loadConfig`, `setConfigValue`, `unsetConfigValue`, `validateConfigObject` (pure, for the web UI path), `CONFIG_SCHEMA_ID`, `configSchemaDocument()`, `Config`, `ConfigExplain`, `ConfigError`, `ConfigIssue`, `ConfigSource`, `LoadConfigOptions`, `WideningReport`, and the key-name/value types. Internal files (`schema.ts`, `validate.ts`, `resolve.ts`, `write.ts`) are imported only inside the module. `Config` is an immutable snapshot: `get(key)` returns the effective value (array sets returned as copies), `explain(key)` returns `{ value, source, ignoredWidening? }`, `explainAll()` returns every key plus all widenings. Unknown key names are type- and runtime-rejected (`unknown-key` error) so no caller can read a setting the schema does not declare.

## Risks / Trade-offs

- [A trust setting added later without a wider-direction declaration gets no tighten-only protection] → The inventory is closed: an undeclared key is an unknown-key error, so a new setting cannot silently exist in files. The schema declaration forces a `trust` field decision at inventory time.
- [The hash binding approves a set of widenings atomically, not per key] → Matches the spec (one hash of "the widening values"); per-key approval granularity is a store/UI concern for a later change.
- [`preset` does not expand in v1 (D6)] → Learning-support preset scenarios that need expansion are deferred to that capability's implementation; the tighten-only mechanics they rely on are in place.
- [`$schema` consumers] → The identifier is a constant, not a fetch target; editors fetching it get nothing, but validation is local and version-exact (D1).

## Migration Plan

Not applicable: no shipped installation exists. Rollback is removing `packages/devweft/src/config/`; nothing else imports it yet.

## Open Questions

None remaining in scope. Deferred by design: CLI rendering (M1-11), web UI (M5), approval storage/flow (store module), preset expansion (learning-support implementation), redaction kind labels and secret sources (logging/keychain modules — archived OQ3/OQ4, owned elsewhere).
