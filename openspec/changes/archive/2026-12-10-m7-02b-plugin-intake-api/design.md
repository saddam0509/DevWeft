# Design: M7-02b plugin intake API routes, serve handlers, and CLI (part B)

Implements the transport for the living spec
`openspec/specs/plugin-intake/spec.md` (DW-012; ADR-024; ADR-034;
ADR-017; ADR-018). Settled mechanics below; no requirement changes
(`skip_specs: true`).

## Shared contracts (verbatim from the living spec / ADRs)

- Plugin approval is admitted only under the `local` scope via `admit()`;
  a remote principal SHALL NOT approve a plugin (ADR-018; DW-022).
- Approval presents the manifest's declared capabilities — port, read/write
  paths, network origins, `maxMemoryMb`, `maxTimeMs`, and on Windows the
  reduced-isolation label — before the approver confirms (ADR-034; DW-012;
  DW-022).
- The running controller is the single store writer (ADR-017): the CLI never
  opens the store; mutations check the admitted Principal server-side.
- When origins are declared, DevWeft cannot restrict network to those
  origins and the plugin gets full network access; approval requires an
  explicit acknowledgement of that fact (part A `approvePlugin` gate).

## Decisions

- **Routes mirror the skill routes.**
  `GET /v1/plugins` and `GET /v1/plugins/:id` are read-scope store reads in
  `api/api.ts`, filtered to `kind === 'plugin'` exactly as the skill reads
  filter to `kind === 'skill'`. A skill id on a plugin route 404s as an
  unknown plugin intake, and the existing skill routes keep 404ing plugin
  rows (kind isolation over HTTP). Writes are local-scope `command` routes
  delegated to the injected `TaskCommandHandler`; the api module never
  imports the plugins or controller modules.
- **`GET /v1/plugins/:id` returns the approval description.** The detail
  shape carries the intake row plus `describeForApproval` output
  (`name`, `port`, `readPaths`, `writePaths`, `origins`, `maxMemoryMb`,
  `maxTimeMs`, `fullNetwork`, `treeDigest`, `licence`, `risk`, `status`,
  `warnings`, `text`) and the stored findings. The api module imports
  `describeForApproval` from `../plugins/index.ts` (its port) to build it;
  reads never mutate.
- **Serve handlers own the mutations.**
  `ServeHandler.handleCommand` gains plugin branches before the generic
  fallthrough:
  - `POST /v1/plugins` → `handlePluginAdd`: `requireHumanPrincipal` first,
    then `landPlugin` with a generated intake id and
    `origin: 'controller-add'` (same as `handleSkillAdd`).
    `PluginIntakeError` → 400 envelope with the intake error code.
  - `POST /v1/plugins/:id/commands` → `handlePluginCommand`:
    `requireHumanPrincipal` first, then `approve` (`approvePlugin` with
    `acknowledgeFullNetwork: body.acknowledgeFullNetwork === true`),
    `reject`, or `revoke` (`revokePlugin` through the handler's plugin
    host), else 400 `unknown plugin command`.
  - `reject` is the admission-time decline: it settles the intake through
    the plugins-leg of `decideIntake` (no approval row, status stays
    unapproved), mirroring `handleSkillCommand`'s reject. `overrideSkill`
    and `rejectSkill` are never called for plugins (part A decision).
  - Error mapping: `AccountsError` (human-principal refusal) → 403
    `insufficient-scope`; `PluginIntakeError` → 400 with its code
    (`FULL_NETWORK_NOT_ACKNOWLEDGED`, `WRONG_INTAKE_KIND`, `PORT_OCCUPIED`,
    `MANIFEST_INVALID`, …); `SkillsError` → 400 with `WRONG_INTAKE_KIND`
    when the message carries it. Refusals write nothing.
- **Plugin host ownership.** `ServeHandler` owns one `PluginHost`, built
  lazily via `createPluginHost` over `createSandboxBackend()` (the same
  construction the dispatcher uses) and injectable through a new optional
  constructor option `pluginHost` for tests. Revocation stops through it;
  starting plugins stays a controller-internal operation (no start route in
  this task — admission and start are separate concerns, and part A already
  gates start with `verifyBeforeStart`).
- **CLI mirrors `skill.ts`.** `cli/plugin.ts` exports
  `runPluginCommand(options, io)` over `LoopbackClient` with an injectable
  client seam (`PluginApiClient`), exactly like `SkillApiClient`:
  - `add <plugin-dir>` resolves the folder to an absolute path client-side
    and POSTs `/v1/plugins`.
  - `list [--status <status>]` GETs `/v1/plugins`.
  - `show --id <intake-id>` GETs `/v1/plugins/:id` and prints
    `description.text` verbatim (sanitised) in text mode.
  - `approve --id <intake-id> [--acknowledge-full-network]`: first GETs the
    detail and prints the approval description text verbatim; when
    `description.fullNetwork` is true and the flag is absent, it prints the
    disclosure text to stderr and exits 1 with no state change (no POST).
    Otherwise it POSTs `approve` with `acknowledgeFullNetwork` set from the
    flag.
  - `reject --id` and `revoke --id` POST their commands.
  - `--json` emits one JSON object per line (`jsonLine`), like `skill.ts`.
- **Dispatch is one case plus one USAGE line** in `cli/index.ts` (the TUI
  worker edits this file too; keep the change local).

## Scenario → test map (living spec + task acceptance)

| Living scenario / acceptance | Test |
| --- | --- |
| Local principal approves (admission + approval recorded) | `serve-plugins.test.ts`: unknown-token 401s; local approve over HTTP records the approval + pinned digest |
| Remote principal cannot approve | handler-level refused principals (remote ×2, read-only cli, approve-scope ui) → 403, no approval row, status unchanged |
| Approver sees capabilities before approving | `plugin.test.ts`: `show` prints the `describeForApproval` text verbatim; `approve` prints it before POSTing |
| Full-network acknowledgement (task acceptance) | HTTP approve without ack → 400 `FULL_NETWORK_NOT_ACKNOWLEDGED`, no state change; with ack → 200. CLI approve of an origins plugin without `--acknowledge-full-network` exits non-zero with the text and never POSTs |
| Read scope vs local scope (task acceptance) | `GET /v1/plugins[/:id]` 200 with the bearer token; writes 401 without it; handler-level non-human principals 403 on every mutation |
| Kind isolation over HTTP (task acceptance) | plugin rows absent from `/v1/skills` and 404 on `/v1/skills/:id`; a skill id on `/v1/plugins/:id` 404s; skill `approve` on a plugin id → 400 `WRONG_INTAKE_KIND`; plugin `approve` on a skill id → 400 `WRONG_INTAKE_KIND` |
| Revocation stops a plugin (living spec) | HTTP revoke records `revoked`, stops via the injected host, and a later `verifyBeforeStart` refuses `REVOKED` |
| CLI is a loopback client only | `plugin.test.ts` runs a real in-process controller (store + ServeHandler + API) and drives `runPluginCommand` through discovery; no controller ⇒ exit 4 |

## Platforms

No platform-specific behaviour: the approval description already carries the
reduced-isolation label on win32 (part A), and the routes/CLI are
platform-neutral.

## Architect review (2026-12-10)

Reviewed the diff. Plugin reads are read scope and mutations are local scope, with `requireHumanPrincipal` in every serve handler. The full-network acknowledgement is enforced on the server: `approvePlugin` receives `acknowledgeFullNetwork` only when the body sets it to `true`. The CLI's `--acknowledge-full-network` gate is an extra check, not the only one. Tests cover the HTTP acknowledgement refusal, non-human principals (403), admission (401), and kind isolation in both directions over HTTP. Merged docs/foundation cleanly. Reran: `tsc` 0 errors; `npm run check` (CI=true) 1420 pass / 0 fail; `openspec validate --strict` valid.
