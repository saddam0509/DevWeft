# Tasks

## 0. Traceability (EDU/AC ids → requirements)

| ID | Requirement in this delta |
|---|---|
| EDU-14 (simulated contribution) | Contribution runs on a local simulated upstream, never a real one |
| EDU-14 (licence/rules/AI policy) | Licence and contribution rules gate the pathway before branching |
| EDU-15, AC-36 | Team projects share local Git and OpenSpec with scoped rotating roles |
| EDU-16 (authoring) | Educator workspace authors data-only curricula on existing packs |
| EDU-16 (hidden tests) | Hidden tests are host-reviewed and never shown to learners |
| EDU-16, AC-37 | Cohort evidence is local, selected and consent-gated |
| EDU-16 (assistance/viva), AC-29 base | Assistance defaults and viva reuse settled assessment rules |
| AC-19 (isolation admission) | Hidden/lab validators refuse below the sandbox floor (inherited, design D6) |
| OA-33 (decided 2026-12-14, Groups A–D), R-N19 | Referenced runtimes follow groups (Educator workspace requirement) |
| §7 primitives/instance/assistance (R-Q04) | Composed by all requirements; composed, never restated |

PRD trace: DW-026 (interactive learning paths, extended with the collaboration and
educator layer), DW-025 (host-reviewed operations for educator labs), DW-022 (audit
trail for reviews, attribution and consent records), DW-023 (cost/privacy fences),
DW-021 (assistance levels). ADRs: ADR-013, ADR-017, ADR-021, ADR-022, ADR-026,
ADR-028, ADR-035.

## 1. Specification (this change)

- [x] 1.1 Create the change with proposal, design (incl. the predecessor overlap
  table) and the ADDED-requirements delta on `learning-paths` covering the simulated-
  upstream contribution pathway with its licence/rules gate, local team projects with
  scoped rotating roles, the educator authoring workspace, host-reviewed hidden tests
  never shown to learners, consent-gated local cohort evidence, and educator
  assistance/viva settings reusing settled rules; verify `openspec validate
  learning-collaboration-and-educator --strict` passes
- [x] 1.2 Verify at most 8 requirements, every requirement cites a PRD/ADR id, is at
  most 500 characters, and carries at least one deterministic scenario; verify
  `openspec validate --all --strict` passes

## 2. Contribution pathway (implementation, after `learning-paths` + primitives)

- [x] 2.1 Simulated upstream fixture loader (local Git remote, fixture issues, licence,
  rules and maintainer AI-policy records) over the existing checkout/GitRunner seams;
  draft-review records stored as labelled simulated instance evidence; verify tests
  cover the offline simulated-PR scenario and the real-upstream refusal (no network
  call, no credential read) against a temporary Store
- [x] 2.2 Licence/rules/AI-policy gate before branching: record licence (SPDX where
  present), rules-read acknowledgement and AI policy; refuse unknown licence, unread
  rules and AI-forbidden plans with the missing fact named; verify the refusal tests
  including the flooding-refusal scenario, all deterministic and offline

## 3. Team projects (implementation)

- [x] 3.1 Shared local repository + shared OpenSpec change surface with local profile
  labels (no accounts/server), LAN file remote treated as plain Git with honest
  divergence when unreachable; verify AC-36 two-profile scoped-task scenario
- [x] 3.2 Scope enforcement (write only inside the writer's scope), cross-profile
  review record before merge via the roles seam, and explicit rotation handover
  records; verify unreviewed-merge and cross-scope-write refusals and the rotation
  scenario

## 4. Educator workspace (implementation)

- [x] 4.1 Authoring by reference (curriculum/course/path composition, starter-repo
  templates, rubrics) producing data-only packs through the R-Q01 envelope and R-Q03
  admission unchanged; referenced runtimes follow OA-33 groups (A behind the R-N19
  licence gate, B detect-only, C sandbox-only, D refused by name); verify the
  publishes-nothing scenario and the executable/Group-D refusal
- [x] 4.2 Host-side hidden validators: bodies held outside learner-visible content,
  never rendered/copied/sent to a model, verdict-only learner view with generic
  reason and not-tamper-proof label, pack-shipped hidden bodies refused at admission;
  verify the non-disclosure scenario (workspace and model context scanned) and the
  below-floor refusal (AC-19)

## 5. Consent, assistance and viva (implementation)

- [x] 5.1 Per-learner consent records (scope, granted/denied, timestamp) gating the
  settled R-P06 local selected redacted export; denial exports nothing, cohort views
  are derived local summaries only; verify AC-37 denial and consented-export scenarios
  with network disabled
- [x] 5.2 Educator assistance defaults as recorded activity policies over the settled
  levels (no permission/sandbox/spend change) and viva over explain-back/rubric
  levels unchanged, model steps eligible-only and labelled with scripted fallback;
  verify the default-does-not-widen-fences and no-eligible-model viva scenarios with
  fakes

## 6. Validation and handover

- [ ] 6.1 Run `openspec validate learning-collaboration-and-educator --strict` and
  `openspec validate --all --strict`; verify both pass
- [ ] 6.2 Run `npm run check` and the collaboration/educator tests; verify green
  before archive
- [ ] 6.3 Archive in order: `learning-paths`, then `learning-primitives-and-progress`,
  then `learning-assessment-portfolio`, then `learning-scales-and-comprehension`,
  `learning-debug-and-failure-labs`, `learning-retention-and-knowledge`, then this
  change, so the composed living spec validates; the lead architect updates
  PROJECT-STATUS.md and SESSION-HANDOVER.md after integration

## Workflow follow-up

- Implement after `learning-paths` and `learning-primitives-and-progress` are
  implemented (Phase Q sequencing; brief §12 Wave C for EDU-15/EDU-16).
- OA-33 was decided by the owner on 2026-12-14 (Groups A–D) and is specified here by
  reference, not open; R-N19 licence verification still gates each Group A fetch.
  OA-29, OA-30, OA-31, OA-32, OA-34, OA-35 and OA-36 remain open owner decisions
  (design.md Open questions); none blocks this spec.
