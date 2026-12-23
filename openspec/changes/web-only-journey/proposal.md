# Web-only journey

## Why
The owner asked on 2026-12-23 that a user can use DevWeft from the web app alone. A Chrome walk-through on an isolated home (create project → task → free worker → review → integrate) found the remaining dead ends: requirements chat needs a server environment key, integrated tasks have no merge step, the encrypted vault can only be unlocked by an environment variable, run settings are CLI-only, and empty states tell people to run CLI commands (PRD DW-003, DW-024; ADR-028 kept, ADR-041).

## What Changes
- Requirements chat starts from a connected provider (Connections) or a registered agent CLI; the controller sends the key bound to that provider from the vault. The environment key stays as a fallback.
- Integrated tasks show a merge step: the exact git command, a button that opens a project shell in the web terminal with the command typed (the person presses Enter, ADR-028: DevWeft never writes the target branch), and Approve merge.
- Keys page unlocks the encrypted-file vault with a passphrase when no OS keyring exists.
- Settings General edits the run settings `testCommand`, `maxWorkers` and `stallMinutes` over `PUT /v1/config/:key` (local human only; spend, sandbox and egress keys stay CLI-only).
- Empty Tasks and Keys pages point at web actions, not CLI commands. The folder browser hides dot-folders.

## Impact
- web-ui spec (ADDED). Code: packages/devweft/src/ideation, cli/serve.ts (config keys, ideation key resolver); packages/web/src ideation-panel, task page, approvals view, vault view, settings, tasks empty state, folder browser.
