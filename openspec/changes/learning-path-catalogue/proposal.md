# Proposal: learning-path-catalogue

## Why

The owner asked to complete the planned multiple learning paths. Today the Learn area
shows one flagship mission (`apartment-maintenance-001`) and the `path`/`curriculum` pack
kinds exist in the manifest, but there is no user-visible catalogue of learning paths
over shared packs and skills. (DW-026; EDU-21, EDU-26; AC-21; ADR-013.)

## What changes

- A bounded catalogue of named learning paths built from pack references and skills
  (`path` packs) that share one immutable pack version across paths and never copy pack
  bodies or delete learner progress.
- Web UI and TUI surfaces list the paths, their skill graph, linked packs and honest
  availability (installed, missing locally, or planned) with no downloads.
- Path selection sets a goal only; instances, evidence and progress survive any switch.

## Planned paths (from the learning brief §5 and §8.1)

| Path id | Title | Focus |
|---|---|---|
| web-foundations | Web application foundations | HTML/CSS/JS, local server, data, accessibility |
| data-and-sql | Data and SQL | Schema, queries, data quality, reporting |
| testing-and-release | Testing and release | Tests, CI, backup/restore, safe release |
| security-foundations | Security foundations | Auth, roles, safe uploads, threat modelling in isolated labs |
| ai-engineering | AI engineering | Eligible models, prompts, MCP tools, evaluation |

## Not included

- The full twenty-mission target catalogue is not built by this change; each mission
  remains its own future pack change after learner feedback (brief §5).
- No registry, download, signing or hosting (OA-29/OA-31/OA-35).

## Traceability

DW-026, DW-025; EDU-21, EDU-26; AC-21; ADR-013, ADR-041; owner request 2026-12-18.
