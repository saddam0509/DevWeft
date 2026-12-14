# Tasks

## 0. Traceability (EDU/AC ids → requirements)

| ID | Requirement in this delta |
|---|---|
| EDU-04 (simulation), AC-25 | Virtual company runs a labelled simulated sprint cycle |
| EDU-04 (in-simulation change/defect), EDU-20 (client/feedback), AC-25 | Client changes and defects stay inside the simulation |
| EDU-20 (founder path) | Founder path builds an evidence-backed business case |
| EDU-21 (specialty reference activities) | Specialist tracks are reviewed reference activities |
| EDU-21 (OA-33 tools; Renode/Godot), AC-19 base | Specialist tools follow OA-33 groups, never silently installed |
| EDU-26 (question banks, drills, viva) | Career rehearsal uses the learner's own project evidence |
| EDU-26/EDU-04 (no fabricated credentials or guarantees) | Career output never fabricates credentials or guarantees |
| EDU-21/EDU-26 (career paths), AC-21 | Career paths compose over shared packs without deleting progress |
| OA-33 (decided 2026-12-14, Groups A–D), R-N19 | Referenced runtimes follow groups (Specialist tools requirement) |
| §7 primitives/instance/assistance (R-Q04) | Composed by all requirements; composed, never restated |

PRD trace: DW-026 (interactive learning paths, extended with the career layer), DW-025
(specialist integrations for specialty labs), DW-022 (audit trail for simulation
events, estimates and evidence), DW-023 (cost/privacy fences; no fabricated credentials),
DW-021 (assistance levels). ADRs: ADR-013, ADR-017, ADR-021, ADR-022, ADR-026, ADR-028,
ADR-035.

## 1. Specification (this change)

- [x] 1.1 Create the change with proposal, design (incl. the predecessor overlap
  table) and the ADDED-requirements delta on `learning-paths` covering the labelled
  virtual-company sprint cycle with in-simulation change/defect handling, the
  evidence-backed founder path, reviewed specialist reference activities with
  OA-33-grouped tools, career rehearsal drawn from the learner's own evidence with no
  fabricated credentials, and career paths composing over shared packs; verify
  `openspec validate learning-career-and-specialist --strict` passes
- [x] 1.2 Verify at most 8 requirements, every requirement cites a PRD/ADR id, is at
  most 500 characters, and carries at least one deterministic scenario; verify
  `openspec validate --all --strict` passes

## 2. Virtual company simulation (implementation, after `learning-paths` + primitives)

- [ ] 2.1 Authored playbook packs (`simulation` kind): seeded persona/event sequences
  for roles, sprints, stand-ups, estimates, QA defects, client changes, PR-style
  review, retrospectives and releases over the learner's own branch through the
  existing checkout/task seams; every artefact stored as labelled simulated instance
  evidence; verify AC-25 ticket scenario (defect + change request → review evidence)
  and the simulated-label scenario against a temporary Store, deterministic and offline
- [ ] 2.2 In-simulation fences: change/defect events land only at safe checkpoints as
  persona records, no real client/repository/release contact, simulated label retained
  on every export; verify the change-request and defect scenarios, including the
  refused real-employer export

## 3. Founder path (implementation)

- [ ] 3.1 Founder-case records (discovery, competition, MVP, business model, cost,
  feedback, metrics, privacy, pitch) as checkable primitives with a stored
  evidence/assumption status per claim and distinct rendering; verify the
  assumption-labelled scenario
- [ ] 3.2 Local-prototype discipline: MVP completes as a local build record distinct
  from launch/customer/revenue, pitch stays rehearsal with no posting path; verify the
  local-prototype scenario with network disabled

## 4. Specialist tracks (implementation)

- [ ] 4.1 One reviewed reference activity per approved specialty (IoT, robotics, games,
  networking, GIS, CV, scientific computing, data science, blockchain fundamentals,
  accessibility, media, green computing) on free simulators, synthetic data or disclosed
  optional hardware, through the R-Q01 envelope and R-Q03 admission unchanged; verify
  the no-paid-hardware scenario and the unreviewed-content refusal
- [ ] 4.2 OA-33 tool handling for specialty labs: Group A optional packs fetched only on
  profile need behind the R-N19 licence gate, Group B (QEMU, containerlab, Mininet,
  Renode, Godot, OpenTofu) detect-only with "install X to unlock" and learner-action
  runs at the sandbox floor, Group C sandbox-only, Group D refused by name; verify the
  missing-tool and installed-tool scenarios plus the below-floor refusal (AC-19)

## 5. Career rehearsal and paths (implementation)

- [ ] 5.1 Evidence-bound rehearsal packs: question banks, take-home exercises,
  code-review and debugging drills, viva prompts and role-based feedback seeded from the
  learner's recorded artefacts, reusing R-P06 rubric/explain-back/attribution and
  eligible-only model steps with scripted fallback; verify the evidence-bound drill,
  no-evidence and no-eligible-model scenarios
- [ ] 5.2 No-fabrication fences: completion and export derive only from recorded
  evidence, unbacked employer/credential/outcome claims refused with the missing
  evidence named, simulated experience exports labelled simulated; verify the
  fabricated-credential refusal scenario
- [ ] 5.3 Career/subject paths as reference graphs over shared packs (brief §8.1):
  two paths share one immutable pack version, single-topic use without enrolment, goal
  change deletes no progress; verify AC-21 both scenarios

## 6. Validation and handover

- [ ] 6.1 Run `openspec validate learning-career-and-specialist --strict` and
  `openspec validate --all --strict`; verify both pass
- [ ] 6.2 Run `npm run check` and the career/specialist tests; verify green before
  archive
- [ ] 6.3 Archive in order: `learning-paths`, then `learning-primitives-and-progress`,
  then `learning-assessment-portfolio`, then `learning-scales-and-comprehension`,
  `learning-debug-and-failure-labs`, `learning-retention-and-knowledge`,
  `learning-playgrounds`, `learning-collaboration-and-educator`, then this change, so
  the composed living spec validates; the lead architect updates PROJECT-STATUS.md and
  SESSION-HANDOVER.md after integration

## Workflow follow-up

- Implement after `learning-paths` and `learning-primitives-and-progress` are
  implemented (Phase Q sequencing; brief §12 Wave B for EDU-04, Wave C for EDU-20/EDU-26,
  Wave D for EDU-21).
- OA-33 was decided by the owner on 2026-12-14 (Groups A–D) and is specified here by
  reference, not open; R-N19 licence verification still gates each Group A fetch.
  OA-29, OA-30, OA-31, OA-32, OA-34, OA-35 and OA-36 remain open owner decisions
  (design.md Open questions); none blocks this spec.
