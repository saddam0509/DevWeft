# Default quality stack: OpenSpec, Graphify and Ponytail installed with DevWeft

## Why
Owner decision 2026-12-23: Ponytail, Graphify and OpenSpec must come with DevWeft by default, not only be detected. Today `execution/quality-stack.ts` only checks for `openspec/` and `graphify-out/graph.json` and adds prompt lines (PRD DW-008, DW-012, DW-013; ADR-036, ADR-037).

## What Changes
- OpenSpec (`@fission-ai/openspec` 2.4.2, MIT) is used from PATH and installed user-level on the person's click (`POST /v1/setup/quality/openspec/install`, `npm -g`); it is not bundled because its dependencies include BlueOak-1.0.0 packages outside the ADR-028 allowlist (owner exception needed to bundle); registering or creating a project runs `openspec init` non-interactively when `openspec/` is missing (opt-out per project).
- Graphify (Apache-2.0, Python `graphifyy`) is installed by a Setup "Quality stack" step via `pipx` or `uv tool` only on the person's click; when present DevWeft builds the graph locally (`graphify update .`, no model backend) on registration and after each integration.
- Ponytail (MIT, © its author, credited in the technology register and About licences): DevWeft ships its rule text and writes it, credited, into the project's agent instructions (`AGENTS.md` block, `.claude/skills/ponytail/SKILL.md`, `.opencode/skills/ponytail/SKILL.md`) with no hooks.
- Ponytail level per project: off | lite | full | ultra (default full), stored with the project; the worker prompt includes the level's rules.
- Routes: `GET /v1/projects/:id/quality` → `{ openspec: { installed, version|null, initialised }, graphify: { installed, version|null, graphAgeMs|null }, ponytail: { level, installed } }`; `PUT /v1/projects/:id/quality` with `{ ponytail?: level, openspec?: 'init', graphify?: 'build' }`; `POST /v1/setup/quality/graphify/install`.
- Web: Setup "Quality stack" step and a project Settings card showing the three with actions.

## Impact
- Specs: worker-execution (ADDED). Code: execution/quality-stack.ts, api routes, project registration, setup, web setup/settings; technology register; package.json dependency (owner-approved 2026-12-23).
