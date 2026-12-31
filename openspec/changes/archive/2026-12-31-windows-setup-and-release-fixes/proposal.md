# Proposal — windows-setup-and-release-fixes

## Why

A user on a fresh Windows install reported (2026-12-30):

1. Tasks, Reviews and Chat did nothing when clicked. With no project, those project routes formatted to `#/` and silently stayed on the overview (fixed in 0.1.4, recorded here).
2. Every agent plugin showed "State unknown". Discovery ran agent CLIs by bare name with `execFile`, which cannot start npm's `.cmd` shims on Windows, so `claude plugin list --json` always failed. Agents missing from the computer also showed "unknown".
3. The plugin service and discovery took the home folder from `HOME`, which Windows does not set, so paths such as the OpenCode plugins folder became relative to the working directory.
4. A successful OpenCode pointer-file install read like an error ("symlink refused with EPERM").
5. Releases had no Windows binary, and published releases are immutable, so a binary cannot be attached afterwards.

## What changes

- Project areas with no project open Projects with a toast saying a project is needed.
- Discovery's process runner resolves Windows commands through PATHEXT and wraps `.cmd`/`.bat` shims (reuses the sandbox's `resolveWindowsSpawn`).
- `serve` uses `os.homedir()` instead of `HOME`.
- The catalogue reports an agent not installed on this computer as `installed: false`, not installable, with that reason; the web text for a null state says the agent CLI did not answer.
- A successful install re-scans discovery so the catalogue shows the new state.
- The pointer-file install message says the install worked and why a pointer file was used.
- `release.yml` creates a draft release; a `windows-latest` job builds and smoke-tests `devweft-windows-x64.exe`, adds its `SHA256SUMS` line, attaches it and publishes the release.

## Traceability

- PRD: DW-003, DW-005, DW-021, DW-022. ADR: ADR-016, ADR-019, ADR-023, ADR-028, ADR-042. GitHub issue: none (user report).
