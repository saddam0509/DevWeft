# Design: M10-01 agent plugins (ADR-042; GitHub #91)

## Context and constraints

ADR-042 fixes the product behaviour; `docs/architecture/UX-API-CONTRACTS.md` fixes the shapes. Module boundaries (ADR-029, `scripts/check-boundaries.ts`): the `api` module never imports `discovery` or `agentplugins` — serve passes seams through `createApiServer` and structural types. The CLI never opens the store (ADR-017; loopback client only). All process execution is argv arrays, no shell, through injected `CommandRunner` seams. Discovery is cached/coalesced with a 60 s-friendly scan already in place.

Verified on the owner's machine (2026-12-11): `claude plugin list --json` reports `egm@egm` 0.2.0 and `tokeneconomizer@tokeneconomizer` 0.1.0, both `enabled: true`; `codex plugin list --json` is supported and returns `{ installed: [{ pluginId, … }] }`; `~/.tokeneconomizer/bin/te status --json --cwd … --host claude` returns the fixture shape (`ledger`, `microskills`, `toolprune`); `~/.config/opencode/plugins/tokeneconomizer.ts` is a symlink to the TokenEconomizer clone. TE upstream HEAD is `7993da53b42288263e2837c96707a2fc30f90066` (ADR-042's `7993da5`).

## Decisions

### 1. Detection seams stay inside discovery

`DiscoveryAgent` gains optional `plugins?: DiscoveryPlugin[]` (`{ id, installed, enabled, version }`; `null` = cannot tell locally). When the agent binary resolved, `probeAgent` also runs plugin probes via the existing `commandRunner` with `VERSION_TIMEOUT_MS` timeouts:

- **Claude Code**: `claude plugin list --json`. Parse the JSON array; match `tokeneconomizer@*` / `egm@*`; take `enabled` and `version`. Parse failure, missing flag support, timeout, or non-zero ⇒ both entries `installed: null` (never guessed). An entry in the list with `enabled: false` reports `installed: true, enabled: false`.
- **Codex**: `codex plugin list --json` (argv `['plugin','list','--json']`). Parse `{ installed: [{ pluginId, name?, enabled?, version? }] }`; match `pluginId` prefix `tokeneconomizer@*`/`egm@*` (and bare `name` equality as fallback). When the command fails or its output is not JSON, both entries report `installed: null` (reason: JSON list unsupported). Never fall back to parsing the human table.
- **OpenCode**: the file seam `fileExists` plus a new optional `isSymlinkRecognized(path)` seam. TokenEconomizer: `<config>/opencode/plugins/tokeneconomizer.ts` exists ⇒ `installed: true, enabled: null, version: null`; absent ⇒ `installed: false`. EGM: no documented local marker ⇒ `installed: null` always (never guessed). The symlink-recognition seam is only used for sandbox/report wiring, not needed for this existence check.
- **gemini-cli / cursor-agent**: no entries (absent field stays absent when not checked).

Probes run after the binary resolves; a not-installed agent gets no `plugins` field. Every plugin probe is individually try/caught: one failing check degrades to `null` entries and never breaks the scan.

### 2. New `agentplugins` module owns catalogue, install, report

`packages/devweft/src/agentplugins/` (types, catalogue, install, report, index):

- **Catalogue**: `pluginOffers(state)` builds the two `AgentPluginOffer`s. `state` maps agent id (`claude-code`|`codex`|`opencode`) to its discovery `plugins` entries, so `installed` derives from the latest scan. `changes` strings list exact install effects (TE: session hooks, state in `~/.tokeneconomizer`, Python 3.10+, DevWeft sets `toolprune=propose`; EGM: skills/reviewers only, no hooks). Licence: TE `MIT`, EGM `Apache-2.0`. `installable` per agent: claude-code true (both), opencode TE true / EGM false with reason ("no documented OpenCode install marker"), codex false for both with reason ("Codex marketplace install is not offered yet"). Already-installed entries stay listed with `installed: true`.
- **Install**: `installPlugin({ pluginId, agent, confirm, principal }, deps)` returns `{ ok, detail, commands }` where `commands` is the argv arrays actually run (in order). Gates, in order: unknown plugin id ⇒ refuse `ok: false` (no commands); `confirm !== true` ⇒ refuse (no commands); non-human principal (`requireHumanPrincipal` semantics: remote kind or missing `local` scope) ⇒ refuse; agent not installable ⇒ refuse with reason. Execution uses the injected `CommandRunner` (argv arrays, `execFile`, no shell):
  - **TE × claude-code**: ensure clone at `<dataRoot>/agent-plugins/tokeneconomizer` (`git clone https://github.com/microsoft/TokenEconomizer <dir>` then `git checkout 7993da53…` when freshly cloned; skip when the directory exists), then `claude plugin marketplace add <dir> --scope user`, then `claude plugin install tokeneconomizer@tokeneconomizer --scope user`, then `<clone>/plugin/scripts/te config set toolprune=propose --global` (falling back to `~/.tokeneconomizer/bin/te` argv when the clone path is absent). Stop at the first non-zero exit, reporting `ok: false` with the failed argv recorded; upstream install scripts are never run.
  - **EGM × claude-code**: `claude plugin marketplace add google/elephant-goldfish-model --scope user`, then `claude plugin install egm@egm --scope user`.
  - **TE × opencode**: create symlink `<config>/opencode/plugins/tokeneconomizer.ts` → `<clone>/plugin/opencode/tokeneconomizer.ts` (ensuring the clone first as above) only after consent; the symlink creation itself runs no command, so `commands` records the clone argv (when run) and the detail names the link. An existing non-symlink file at the target path ⇒ refuse, changing nothing.
  - **EGM × opencode / codex × any**: refuse with the catalogue reason, nothing run.
- **Report**: `buildTokenEconomizerReport({ projects, tePath, runner, now })` — for each registered project (`repositoryPath`) × each host (`claude`/`codex`/`opencode`) whose TE is installed (discovery state passed in), run `<te> status --json --cwd <repo> --host <host>` (10 s timeout) and map `ledger.sessions/effective_tokens/overhead_tokens/nudges`, `microskills.injected_lines`, `toolprune.proposal` onto the contract row. Any failure (missing `te`, non-zero, bad JSON, missing keys) omits that row only. Results cached 60 s in the service; `te` resolved as `~/.tokeneconomizer/bin/te` when it exists, else `<pinned clone>/plugin/scripts/te`. Savings are never estimated — numbers come verbatim from `te status`.

### 3. API seams (routes only)

`packages/devweft/src/api/api.ts`: add route kinds `agent-plugins` (`GET /v1/setup/plugins`, read) and `agent-plugin-install` (`POST /v1/setup/plugins/:id/install`, local); add `AgentPluginsSeam` (`catalogue(): Promise<AgentPluginOfferSeam[]>` and `install(input): Promise<{ ok, detail, commands }>`) declared structurally; `DashboardSeam` gains optional `tokenEconomizer`. The install case reads/consumes the body like the provider-test case, passes `principal`/`scopes` into the seam input (the seam applies the human gate via `requireHumanPrincipal` semantics — replicated structurally, since `api` only knows `Principal`), and answers 400 on malformed body, 501 when unwired, 503 on seam failure. `DiscoveryReportSeam` agents gain optional `plugins`; `DashboardSeam` return gains optional `tokenEconomizer`.

### 4. Serve wiring

`packages/devweft/src/cli/serve.ts`: pass a real `isSymlinkRecognized` seam (lstat `tokeneconomizer.ts` is a symlink) into `createDiscoveryService`; lazily build the `agentplugins` service over the process runner with `dataRoot` = `roots.data`, home, config base, and discovery state from `discoveryService().cached()` (falling back to a fresh `scan(false)`); pass `agentPlugins` into `createApiServer`; `dashboardView` augments its result with the cached TE report (projects from `store.listProjects()`, hosts from discovery state) and omits the field when empty/failing. The install seam is wrapped so the handler applies `requireHumanPrincipal(request.principal)` before delegating — the API layer already refused `kind === 'remote'` or missing `local` scope, and `requireHumanPrincipal` re-checks defence-in-depth.

### 5. CLI

`packages/devweft/src/cli/setup.ts`: `runSetupCommand` accepts `detect`, `plugins` (list), and `plugins install <id> --agent <agent>` with `--agent` and `--yes` flags; list renders offers (installed/installable state per agent); install prompts `Install <name> for <agent>? (y/N) ` via `io.prompt` unless `--yes` — anything but a `y…` answer refuses with exit 2 before dialling (overlay pattern); then POSTs `{ agent, confirm: true }` and prints `detail` plus the argv arrays actually run. `SETUP_USAGE` extended; global `USAGE` setup line and `COMMAND_USAGE.setup` both list `plugins install`; the per-command help test table already covers `setup`, and its assertion string widens naturally via `SETUP_USAGE`.

`devweft status` (`packages/devweft/src/cli/index.ts`): after the existing report, GET `/v1/dashboard` and, when `tokenEconomizer` present, print one line per row (`tokeneconomizer <projectId> <host>: <n> sessions · <effective>s effective tokens · <overhead>s overhead · <facts> facts · <nudges> nudges · toolprune proposals: <k>`); `--json` adds `tokenEconomizerRows` to the object when present. A dashboard read failure degrades silently (status stays exit 0).

### 6. Sandbox binds (execution only; sandbox module unchanged)

`sandbox/index.ts` drops `agentReadOnlyPaths`/`agentWritablePaths` at sealed L2 by design — that module stays untouched. To satisfy "at L1/L2 bind TE state read-write when it exists", `execution/index.ts` adds, next to the existing L1 agent binds, an exported resolver `resolveTokenEconomizerBinds({ homeDir, env })` returning `{ writablePaths, readOnlyPaths }`:

- `~/.tokeneconomizer` exists ⇒ writable.
- `<config>/opencode/plugins/tokeneconomizer.ts` is a symlink ⇒ the resolved target's directory (`<target dir>`) read-only.

When `input.level` is `L1` or `L2`, these append to the spec's ordinary `writablePaths`/`readOnlyPaths` (checkout mounts), **not** the `agent*Paths` fields. At sealed L2 the sandbox then makes them read-only and excludes only home-covering mounts (`normalizeSealedMounts`), so scoped descendants like `~/.tokeneconomizer` survive — the write happens only at L1. Absent paths ⇒ nothing changes. `doctor.ts` prints a matching info line via the same resolver (exported from execution), in both text and JSON output.

### 7. Tests (install-free)

Fake runners everywhere (scripted tables keyed by argv, like `detect.test.ts`); symlink fixtures via real temp dirs; recorded `te status` fixture matching the verified shape. No test spawns a real plugin command, touches the network, or commits `node_modules`.

## Platform notes

Linux/macOS/Windows considered: `where.exe` is already handled by discovery's resolver; `lstatSync` symlink checks behave on all three (Windows symlinks need privilege — absent/exception ⇒ plugin folder not bound, TE state folder still binds). No platform-specific install paths beyond XDG/home joins.

## Risks

- Upstream `claude plugin` flag drift → commands fail with `ok: false` and recorded argv; detection degrades to `null`, never a scan failure.
- Codex `plugin list --json` absent on older builds → `installed: null` rows; catalogue still renders.

## Architect review (2026-12-11)

Approved after the fixes below.
- **Gates:** tsc 0, lint 0 (two worker lint errors fixed), `CI=true npm run check` 1881 passed and 0 failed, web test and build pass, the change validates strict.
- **Architect fixes:**
  - the TokenEconomizer clone is always checked out at the pinned commit, including an existing clone or one left by a failed checkout, so unreviewed upstream code never runs, with a test;
  - the OpenCode install refuses an existing non-symlink file before cloning anything;
  - token counts are rounded in `devweft status`.
- **Real run on the owner's machine** (scratch `DEVWEFT_HOME`, nothing installed):
  - `devweft setup plugins` lists both plugins with every change disclosed;
  - discovery reports TokenEconomizer installed for Claude Code (0.1.0, enabled) and OpenCode, EGM installed for Claude Code (0.2.0), and Codex not installed;
  - after `project add`, `devweft status` shows real TokenEconomizer figures for the claude host (2 sessions, 223,003 effective tokens, 10,035 overhead) and for the opencode host (1 session), which confirms the plugin is active in OpenCode workers.
- **Security:** argv arrays only; install refused without `confirm: true` and for remote principals or those without local scope (same rule as `requireHumanPrincipal`); no upstream install scripts; tool pruning set to propose-only.
- **Follow-ups:** EGM review step (M10-02); setup wizard and dashboard panels (wave 10).
