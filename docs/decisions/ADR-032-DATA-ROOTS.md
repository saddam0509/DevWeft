# ADR-032 — Per-OS data roots with a single-folder override

Date: 2026-12-08 | Status: **Accepted** (owner chose "Option 1" on 2026-12-08; resolves TECHNICAL-ARCHITECTURE §7 question 4) | Decision owner: DevWeft product owner.

## Context

- DevWeft keeps four kinds of files: configuration and the bearer token; data (main store, knowledge indexes, task checkouts, quarantine, approved skills, evidence); logs; caches (models.dev snapshot, browser binaries).
- Linux XDG Base Directory spec separates config, data, state and cache; macOS Time Machine backs up `Application Support` but skips `Caches`; Windows Roaming profiles sync `%APPDATA%` between machines, unsuitable for databases, checkouts and tokens.
- Students with small system disks may want everything on another drive.
- ADR-022 sandboxes hide the home folder; the worker sees only its task checkout, wherever the data root is.

## Alternatives

A. **Native per-OS locations, split by kind, with a single-folder override. Chosen.**
B. One `~/.devweft` on every OS. Rejected: backups include disposable caches and checkouts; ignores platform conventions.
C. Native location but one unsplit folder. Rejected: backup and cleanup tools cannot tell cache from data.

## Decision

| Kind | Linux (XDG variable if set, else default) | macOS | Windows |
|---|---|---|---|
| `<config>` | `$XDG_CONFIG_HOME/devweft` (`~/.config/devweft`) | `~/Library/Application Support/DevWeft/Config` | `%LOCALAPPDATA%\DevWeft\Config` |
| `<data>` | `$XDG_DATA_HOME/devweft` (`~/.local/share/devweft`) | `~/Library/Application Support/DevWeft/Data` | `%LOCALAPPDATA%\DevWeft\Data` |
| `<logs>` | `$XDG_STATE_HOME/devweft/logs` (`~/.local/state/devweft/logs`) | `~/Library/Logs/DevWeft` | `%LOCALAPPDATA%\DevWeft\Logs` |
| `<cache>` | `$XDG_CACHE_HOME/devweft` (`~/.cache/devweft`) | `~/Library/Caches/DevWeft` | `%LOCALAPPDATA%\DevWeft\Cache` |

- **Override:** `DEVWEFT_HOME` (or `--home <dir>` for one invocation) places all four under `<home>/{config,data,logs,cache}`.
- XDG variables are honoured only when they hold absolute paths (per the spec); relative values are ignored.
- Folders are created with user-only permissions (0700; owner-only ACL on Windows); the token file stays 0600 (ADR-018).
- Everything under `<cache>` can be deleted at any time and is rebuilt on demand; nothing irreplaceable is written there.
- `devweft doctor` prints every resolved path and warns when repositories or `<data>` sit on a WSL2 `/mnt/<drive>` mount (slow) or on a network filesystem (SQLite WAL unsafe).
- Implemented in the `Platform` module without a dependency.

## Consequences

- Users find files where their OS expects them; backups skip caches on macOS and with XDG-aware tools.
- Moving an installation means setting `DEVWEFT_HOME` and moving the folders; no automatic migration before 1.0.

## Reversal

Paths are resolved in one function; changing defaults later needs a one-time move step.
