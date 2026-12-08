# ADR-031 — Configuration: JSON files with schema; repository files may only tighten

Date: 2026-12-08 | Status: **Accepted** (owner chose "Option 1" on 2026-12-08; resolves TECHNICAL-ARCHITECTURE §7 question 3) | Decision owner: DevWeft product owner.

## Context

- Secrets never live in configuration: they stay in the OS keychain or the warned file fallback (ADR-021).
- Remote-access settings, pairing and secrets are local-only (ADR-027).
- Settings fall into two scopes: user (data root, accounts, budgets, remote mode, defaults) and project (test commands, allowed runners, sandbox egress allowlist, pinned skills, knowledge include/exclude).
- A project file committed to a repository is written by whoever controls that repository, so it is untrusted input to the user's DevWeft.
- Node reads JSON natively; TOML would need a parser dependency.

## Alternatives

A. **JSON files with a published schema; user file plus optional per-project file in the repository. Chosen:** no dependency, editor autocompletion through the schema.
B. TOML in the same places. Rejected: comments and easier hand-editing do not outweigh an extra dependency, given `devweft config` commands.
C. Store-only settings with JSON export/import. Rejected: project settings could not be versioned and shared with the code.

## Decision

- **Files:** user settings in `<config>/config.json` (config root per §7 question 4); project settings in `.devweft/config.json` at the repository root, optional and committed by the project.
- **Validation:** both files declare `"$schema"` and are validated against a JSON Schema published with DevWeft; unknown keys and invalid values are errors reported with the file and key path, never silently ignored.
- **Commands:** `devweft config get|set|unset [--project]` edit the files and validate before writing; the web UI uses the same API.
- **Precedence:** built-in defaults < user file < project file, with the tighten-only rule below; command-line flags apply to one invocation only.
- **Tighten-only rule for project files:** a project file may narrow trust settings (fewer runners, smaller egress allowlist, lower budgets, stricter approval) but cannot widen them. A widening value (more network access, auto-approval, extra runners, higher budgets) is ignored and reported until the user approves it locally; the approval is stored in the main store, bound to the project and to the hash of the widening values, so a later change to them asks again.
- **Never in any file:** secrets, tokens, remote-access settings, pairing state. The schema rejects them.
- **Runtime state** (tasks, leases, approvals, accounts' limit readings) stays in the store, not in configuration.

## Consequences

- No comments in configuration files; the schema's descriptions and `devweft config` carry the documentation.
- Each trust setting must declare in the schema which direction is "wider", so the tighten-only check is mechanical.
- Cloning a repository never grants it more than the user's own settings allow.

## Reversal

Adding TOML or JSONC later only changes the parser; the schema, precedence and tighten-only rule stay.
