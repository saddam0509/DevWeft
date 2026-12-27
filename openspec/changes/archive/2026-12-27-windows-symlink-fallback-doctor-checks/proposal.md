# Proposal

## Why

On Windows without Developer Mode or administrator rights, creating a symlink
fails with `EPERM`. The OpenCode TokenEconomizer install creates a symlink in
the OpenCode plugins folder, so that install failed on such machines even
though a plain file copy works for OpenCode. Separately, `devweft doctor` did
not report whether symlinks are available on Windows, and did not report
whether the quality tools `openspec` and `graphify` are on PATH with install
steps.

## What Changes

- **OpenCode plugin symlink fallback.** In `packages/devweft/src/agentplugins/install.ts`,
  when `symlink` throws an error with `code === 'EPERM'`, the file is copied
  to the plugin path instead. Any other error still refuses the install and
  copies nothing. The result detail says whether the file was linked or
  copied. `AgentPluginsFileSystem` gains `copyFile`, and the production seam
  in `serve.ts` binds it to `copyFileSync`.
- **Doctor checks.** New `packages/devweft/src/execution/doctor-check.ts`,
  registered from `execution/index.ts`:
  - `windows-dev-mode`: on Windows, probes real symlink creation in a temp
    folder (always cleaned up). Reports `ok` when symlinks work and `warn`
    with Developer Mode instructions on `EPERM`, matching the plugin install
    fallback. Non-Windows reports `ok` (not applicable).
  - `quality-tools`: uses `findOnPath` for `openspec` and `graphify`; warns
    for each missing tool with its real install command
    (`npm install -g @fission-ai/openspec@2.4.2`, `pipx install graphifyy`
    or `uv tool install graphifyy`).
- **Tests.** `agentplugins.test.ts` covers the `EPERM` fallback and a
  non-`EPERM` refusal that copies nothing; `doctor-check.test.ts` covers the
  non-Windows symlink check and the missing-tool hints.

## Traceability

- PRD: DW-002 (platform diagnostics), DW-005 and DW-006 (agent plugin install
  and report), DW-022 (professional quality), DW-023 (privacy and supported
  platforms).
- ADRs: ADR-042 (agent plugin install gates and pinned clone), ADR-032
  (doctor registry and read-only report), ADR-023 (Windows support), ADR-017
  (argv-only execution; no shell strings).
- GitHub issue: none yet.
- EXECUTION.md scenarios: no scenario text changes; the new unit checks and
  doctor output cover the changed behaviour.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `agent-plugins`: OpenCode install falls back to copy when symlink creation
  is refused with EPERM.
- `platform`: doctor reports Windows symlink availability and quality tools
  on PATH.

## Out of Scope

- No new dependency, no network access, no automatic install of OpenSpec or
  Graphify.
- No change to the TokenEconomizer clone pinning, consent gates, or report.
- No change to `main`, no force push, no branch deletion.

## Owner Approval

Not required: no new dependency, no spend, no protected GitHub setting, no
ADR change. Ordinary fix under the continuous-development mandate.
