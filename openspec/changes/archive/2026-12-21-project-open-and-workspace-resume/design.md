# Design: project-open-and-workspace-resume

## Architecture
- Add a local-scope read-only API route `GET /v1/fs/browse?path=<dir>` (and optional `scan=1`) owned by `serve.ts`, returning safe child directories plus repo markers (`hasGit`, `hasOpenSpec`, `hasPackageJson`, `defaultBranch`, `alreadyRegistered`, `suggestedId`). On Windows, an empty `path` lists available drive roots (`C:\`, etc.) and user home; on POSIX, user home and `/`.
- Enforce strict read-only safety: local principal scope required, no symlink escape, no hidden credential directory reads, bounded entry count (200), zero writes.
- Web UI `Open existing project` modal replaces the raw-path-only form with: directory browser (breadcrumbs, click into folders, drive/home shortcuts), `Git` / `OpenSpec` badges, one-click `Open` (auto-fills `id` + `targetBranch`), plus optional raw-path input toggle. Fix empty-state copy mismatch (`Register project` vs `Add project…`).
- TUI palette gains `Open project` (`o` shortcut in empty/project view) reusing the same `GET /v1/fs/browse` + `POST /v1/projects` routes, plus project switcher (`p` / click) and recent project metadata (`lastOpenedAt`).
- Support mid-project entry: detect existing `openspec/changes/` and `docs/` BRS/PRD files and surface a one-click `Resume work` summary.

## Platform notes
- Windows: enumerates drive letters safely without throwing on unready drives; normalizes backslash paths.
- Linux/macOS: starts at `homedir()`, respects permissions cleanly.
