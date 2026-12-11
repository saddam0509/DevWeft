# Proposal: M10-01 agent plugin detection, consent-gated install offer and TokenEconomizer report (GitHub #91)

## Why

DevWeft's mission is AI-driven development without paid subscriptions, so wasted tokens matter (ADR-042 context). Two open-source agent plugins address this: TokenEconomizer (microsoft, MIT) cuts session cost by injecting per-repository micro-skills and proposing tool pruning, and Elephant-Goldfish Model (google, Apache-2.0) provides fresh-eyes reviewer agents. ADR-042 decides the product behaviour ("Detect and offer" + "TokenEconomizer savings" + "Sandbox") and `docs/architecture/UX-API-CONTRACTS.md` fixes the shapes: `DiscoveryReport.agents[].plugins`, `GET /v1/setup/plugins`, `POST /v1/setup/plugins/:id/install`, and `Dashboard.tokenEconomizer`. This change implements them.

## What Changes

- **Plugin detection in discovery** (`packages/devweft/src/discovery/**`): per agent, `plugins` entries for `tokeneconomizer` and `egm`. Claude Code via `claude plugin list --json` matching `tokeneconomizer@*`/`egm@*` (enabled + version); Codex via `codex plugin list --json` when supported, else `installed: null` with a reason; OpenCode via the `tokeneconomizer.ts` file/symlink in `$XDG_CONFIG_HOME/opencode/plugins` (EGM there reports `installed: null` unless a documented marker exists). Argv arrays only, no shell or network walks; one failing check never breaks the scan. Entry order: tokeneconomizer first, then egm.
- **New module `packages/devweft/src/agentplugins/**`**: catalogue (`AgentPluginOffer` for both plugins with `changes` listing exact effects, including TokenEconomizer's session hooks, state in `~/.tokeneconomizer`, Python 3.10+, and DevWeft setting tool pruning propose-only), consent-gated install (`POST /v1/setup/plugins/:id/install` — local scope + human principal, `confirm === true` required; Claude Code via `claude plugin marketplace add` then `claude plugin install` at user scope from a local clone DevWeft makes at pinned commit `7993da53b42288263e2837c96707a2fc30f90066` for TokenEconomizer and the GitHub marketplace for EGM; OpenCode installs by creating the symlink only after confirmation; the `te config set toolprune=propose --global` step follows a TokenEconomizer install; returns the argv arrays actually run), and the TokenEconomizer report builder (per registered project × agent with TE installed, `te status --json --cwd <project root> --host <claude|codex|opencode>` from `~/.tokeneconomizer/bin/te` or the pinned clone, mapped to `Dashboard.tokenEconomizer`, cached 60 s, omitted on any failure, savings never estimated). Codex install is not offered yet (reason recorded).
- **API routes** (`packages/devweft/src/api/**`): `GET /v1/setup/plugins` (read) and `POST /v1/setup/plugins/:id/install` (local) behind a new injected seam; `Dashboard.tokenEconomizer` carried through the existing dashboard seam. The api module imports nothing from `agentplugins` — serve passes seams through `createApiServer`.
- **CLI** (`packages/devweft/src/cli/**`): `devweft setup plugins` (list) and `devweft setup plugins install <id> --agent <a>` (prompts `Install …? (y/N)` unless `--yes`); both added to per-command help and its test table; `devweft status` prints TokenEconomizer lines when present.
- **Serve wiring** (`packages/devweft/src/cli/serve.ts`): discovery symlink-recognition seam, `dashboardView` tokenEconomizer slice, and the plugin catalogue/install seams; install gated with `requireHumanPrincipal`.
- **Sandbox** (`packages/devweft/src/execution/**` + doctor): at L1/L2, bind `~/.tokeneconomizer` read-write when it exists and the resolved OpenCode plugin folder read-only when the `tokeneconomizer.ts` symlink exists; absent ⇒ unchanged; matching doctor info line. Execution delivers both binds at L2 by adding them to the spec's ordinary read-only/writable mount lists (sandbox module untouched; sealed L2 still drops home-covering mounts and makes every listed path read-only).

## Out of scope

EGM review step in the roles designer, install for Codex, uninstall commands, opening the store from the CLI, any change to OmniRoute/DSH/global OpenCode configuration beyond the confirmed symlink file, and editing `openspec/specs/` directly (archived by the lead architect).

## Traceability

- PRD: DW-005 (discover existing installations; guided setup), DW-003 (terminal-first surface), DW-006 (quota visibility), DW-022 (security: no credentials in output), DW-024 (CLI output conventions).
- ADR: ADR-042 (this change; pinned TE commit `7993da5`, propose-only toolprune, OpenCode symlink exception), ADR-041 decisions 5 and 8 (discovery + contracts first), ADR-017 single writer, ADR-018 loopback admission, ADR-020 CLI surface, ADR-022 sandbox levels, ADR-037 graph ownership, ADR-038 integration-first.
- GitHub: #91.
- EXECUTION.md: onboarding/guided-setup scenarios (discovery before first run; confirmation-driven setup).

## Owner approval required

None: ADR-042 already approved consent-gated install, the pinned commit, and the OpenCode symlink exception; no new dependency, spend, or GitHub settings.

## Open questions

None blocking. Codex install is deferred by design (catalogue `installable: false` with reason); EGM for OpenCode is `installed: null` until a documented marker exists.
