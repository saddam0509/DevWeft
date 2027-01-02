# Requirements traceability

Generated 2026-12-09 from `openspec/specs/` (living capabilities citing each PRD id) and the archived OpenSpec proposals (EXECUTION.md scenarios each change addresses; batch 1 proposals state them as "scenarios affected: 2, 3, 5, 8, 9" and as a table row, merged in by hand). Regenerate after archiving changes; do not edit by hand.

## PRD requirements to capabilities

| PRD | Requirement | Capabilities |
|---|---|---|
| DW-001 | Open-source unified product | `third-party-transparency` |
| DW-002 | Ubuntu/Linux, Windows and macOS where supported | `device-profile`, `platform`, `worker-execution`, `worker-sandbox` |
| DW-003 | Terminal-first with local web UI | `cli`, `client-api`, `learning-support`, `task-lifecycle`, `tui`, `web-ui` |
| DW-004 | Multi-project concurrency | `knowledge-index`, `knowledge-search`, `task-lifecycle` |
| DW-005 | Extensible providers and coding harnesses | `plugin-host`, `plugin-intake`, `provider-catalogue`, `provider-eligibility` |
| DW-006 | Multiple authorised accounts | `controller-recovery`, `provider-accounts`, `provider-eligibility` |
| DW-007 | Dynamic single or multiple architects | `architect-leadership`, `provider-accounts`, `provider-eligibility` |
| DW-008 | Merit-based assignment | `merit-ranking`, `provider-eligibility`, `task-lifecycle` |
| DW-009 | Independent execution and review | `task-lifecycle`, `worker-execution`, `worker-sandbox` |
| DW-010 | Durable recovery and leadership handover | `architect-leadership`, `controller-recovery`, `provider-eligibility`, `task-lifecycle`, `worker-execution` |
| DW-011 | OpenCode and gateway fallback | `controller-recovery`, `provider-accounts`, `provider-catalogue` |
| DW-012 | Central evolving capabilities library | `plugin-intake`, `skill-intake`, `skill-registry`, `specialist-integrations` |
| DW-013 | Context and token efficiency | `knowledge-index`, `knowledge-search`, `project-onboarding`, `skill-registry`, `task-lifecycle` |
| DW-014 | Git and Git hosting optional | `git-remote`, `project-onboarding`, `task-lifecycle`, `worker-sandbox` |
| DW-015 | Optional repository onboarding | `project-onboarding` |
| DW-016 | Device-aware infrastructure | `browser-manager`, `device-profile`, `local-models` |
| DW-017 | Browser and test evidence | `browser-manager`, `test-evidence` |
| DW-018 | Local model recommendations | `device-profile`, `local-models` |
| DW-019 | Optional remote access | `remote-access` |
| DW-020 | Replace management tools | Met by the capability set as a whole (consolidated routing, recovery, task board, skills, browser and orchestration management): `provider-eligibility`, `controller-recovery`, `task-lifecycle`, `web-ui`, `skill-registry`, `browser-manager` |
| DW-021 | Student accessibility | `device-profile`, `learning-support`, `local-models`, `tui`, `web-ui` |
| DW-022 | Professional quality | `cli`, `client-api`, `configuration`, `learning-support`, `platform`, `plugin-host`, `plugin-intake`, `remote-access`, `skill-intake`, `skill-registry`, `specialist-integrations`, `test-evidence`, `tui`, `web-ui`, `worker-sandbox` |
| DW-023 | Cost and privacy | `browser-manager`, `cli`, `configuration`, `git-remote`, `knowledge-index`, `knowledge-search`, `learning-support`, `logging`, `platform`, `plugin-host`, `project-onboarding`, `provider-accounts`, `provider-catalogue`, `provider-eligibility`, `skill-intake`, `skill-registry`, `specialist-integrations`, `task-lifecycle`, `test-evidence`, `third-party-transparency`, `web-ui`, `worker-execution` |
| DW-024 | Observability and control | `browser-manager`, `cli`, `client-api`, `logging`, `remote-access`, `task-lifecycle`, `test-evidence`, `tui`, `web-ui` |
| DW-025 | Design and specialist integrations | `specialist-integrations` |

## EXECUTION.md acceptance scenarios to capabilities

| Scenario | Capabilities |
|---|---|
| 1 | `provider-accounts`, `provider-catalogue`, `provider-eligibility`, `worker-execution`, `worker-sandbox` |
| 2 | `architect-leadership`, `controller-recovery`, `merit-ranking`, `provider-accounts`, `provider-catalogue`, `provider-eligibility`, `task-lifecycle` |
| 3 | `controller-recovery`, `task-lifecycle`, `worker-execution`, `worker-sandbox` |
| 4 | `architect-leadership`, `device-profile`, `learning-support`, `local-models`, `merit-ranking`, `provider-accounts`, `provider-catalogue`, `provider-eligibility` |
| 5 | `configuration`, `controller-recovery`, `device-profile`, `knowledge-index`, `knowledge-search`, `local-models`, `logging`, `platform`, `provider-accounts`, `provider-catalogue`, `provider-eligibility`, `task-lifecycle`, `worker-execution`, `worker-sandbox` |
| 6 | `plugin-host`, `plugin-intake`, `skill-intake`, `skill-registry`, `specialist-integrations`, `third-party-transparency` |
| 7 | `browser-manager`, `specialist-integrations`, `test-evidence` |
| 8 | `cli`, `client-api`, `controller-recovery`, `git-remote`, `project-onboarding`, `remote-access`, `task-lifecycle`, `tui`, `web-ui`, `worker-execution`, `worker-sandbox` |
| 9 | `cli`, `client-api`, `configuration`, `controller-recovery`, `logging`, `platform`, `remote-access`, `task-lifecycle`, `tui`, `web-ui` |
| 10 | Release-level: a real development task run end to end by the owner with a bounded budget at each milestone gate (ADR-028); exercises all capabilities, owned by none |
