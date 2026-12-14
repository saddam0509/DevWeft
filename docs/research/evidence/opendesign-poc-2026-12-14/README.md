# OpenDesign proof of concept (OA-28, R-P01 task 1.4)

**Date:** 2026-12-14. **Host:** Ubuntu (Linux), the owner's laptop. **Run by:** the lead architect under the OA-28 approval.

## What was tested

- **Source:** `nexu-io/open-design`, tag `open-design-v0.27.4` (commit `ed27ee5`, 9 Dec 2026), licence Apache-2.0.
- **Install:** built from source in `~/.local/share/devweft-dev-poc/`, outside the repository.
  - Ran `npx pnpm@10.33.2 install --frozen-lockfile`, with a local store and `ELECTRON_SKIP_BINARY_DOWNLOAD=1`.
  - Node 24.21.0. `corepack enable` was not used.
  - The root postinstall builds workspace packages only: no home writes and no downloads (source read before running).
  - pnpm skipped the build scripts of ffmpeg/ffprobe installers, `@google/genai` and `node-pty`.
  - Footprint: 2.7 GB checkout and dependencies, plus a 478 MB pnpm store.
- **Run:** `pnpm tools-dev run web --daemon-port 47456 --web-port 47457` with `OD_DATA_DIR` inside the trial folder and `OD_BIND_HOST=127.0.0.1`.
- **Not run:** `od mcp install`, because it writes global agent configuration.

## Results

| Check | Result |
|---|---|
| Telemetry | Env-gated in source: `POSTHOG_KEY`, `LANGFUSE_*`, `OPEN_DESIGN_TELEMETRY_RELAY_URL` (`apps/daemon/src/analytics.ts`, `langfuse-trace.ts`). The run cleared them. Upstream PRIVACY.md: builds "without telemetry destination credentials send neither class". The browser made no non-loopback requests on any screen tested. |
| Binding | Daemon and web on 127.0.0.1 only. |
| Agent detection | Found every agent CLI on PATH: Claude Code, Codex, OpenCode v2.4.4, Antigravity, Cursor Agent, Grok Build, plus its bundled `vela`. |
| Onboarding default | **Concern.** The first screen promotes "Sign up / Log in" (paid cloud credits) above "Local AI" and "API Key" ([01-home.png](01-home.png)). "Local AI" preselects **Claude Code** and starts "Testing connection…" through it immediately, before the user chooses ([02-localai.png](02-localai.png)). That is a call on a paid subscription. |
| OpenCode route | **Fails.** "Could not start OpenCode: exit 1 · Unrecognized flag: --dir … --pure in command opencode run". The 0.27.4 adapter does not match OpenCode v2.4.4 ([03-opencode.png](03-opencode.png)). |
| Free-route pinning | **Not possible in the UI.** The OpenCode model list is a fixed list (Anthropic, OpenAI and Google ids) and rejects a custom id such as `omniroute/coding-free-fallback` ("No matches", [04-custom-model.png](04-custom-model.png)). The daemon passes a model with `-m`, so an adapter could pin it. |
| Global config | No file under `~/.config/opencode` or `~/.codex` changed. MCP for OpenCode is injected through the `OPENCODE_CONFIG_CONTENT` env var, not a file. |

## Conclusion

OpenDesign 0.27.4 installs and runs locally from source with no telemetry and no global configuration change. It **cannot yet produce a design on the free route through OpenCode**: its OpenCode adapter fails on v2.4.4, and its UI cannot select the free model. The remaining free route is BYOK ("API Key") pointed at a local OpenAI-compatible gateway, which needs the user to enter their own key and allow the loopback host (`OD_ALLOWED_INTERNAL_HOSTS`). An agent must not enter that key, so this is left to the owner.

## Consequences for `design-companions`

- **Detection reports a version and a smoke test, not just presence.** "Found, but its OpenCode adapter fails on the installed OpenCode" is shown as `unknown` with the stderr reason.
- **Launch guidance tells users to choose "Local AI → OpenCode" or BYOK on a free route,** and warns that the default preselects a paid CLI and tests it immediately.
- **Re-test on the next OpenDesign release.** Upstream issue reporting is the owner's choice (public action).

## Cleanup

The server process group was stopped by its recorded PID. The checkout, store and data folder remain under `~/.local/share/devweft-dev-poc/` (3.9 GB) for a re-test; delete that folder to remove everything.
