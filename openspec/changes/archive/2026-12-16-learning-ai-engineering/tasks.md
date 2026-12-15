# Tasks

## 0. Traceability (EDU/AC ids → requirements)

| ID | Requirement in this delta |
|---|---|
| EDU-09 (AI literacy and agent engineering) | All requirements (delegation, evidence verification, injection containment, safe MCP, model choice, no-spend/no-publish fences) |
| EDU-10 (AI Model Arena) | Model Arena runs one pinned bounded task identically on eligible models; Arena reports one sample honestly; Arena and AI lessons never spend, publish or require accounts |
| AC-28 (Arena: equal fixtures, same rubric, unknown metrics not fabricated) | Model Arena runs one pinned bounded task identically on eligible models; Arena reports one sample honestly |
| AC-17 (untrusted markdown cannot escalate) | Learning content and mentor output are data; injection cannot escalate |
| AC-19 (explicit permission and required isolation) | The safe MCP example is loopback, scoped and permission-prompted; Model Arena runs one pinned bounded task (sandbox floor) |
| AC-20 (quota pause, no paid fallback) | Arena and AI lessons never spend, publish or require accounts |
| AC-40 (unknown/paid service fails closed) | Model choice explains eligibility from the catalogue, free-only |
| AC-29 (independent-mode honesty, via R-Q04) | Composed by all requirements (assistance levels govern AI help; never restated) |
| §6/§7/§7.1/§7.2 (untrusted content, primitives, mentor contract) | Composed by all requirements (R-Q03/R-Q04); composed, never restated |
| §8.2 AI/RAG/MCP + DevWeft orchestration rows | The safe MCP example; Delegation taught as a constrained task; Model Arena (fake/free worker in scratch copies) |
| OA-33 (decided 2026-12-14, Groups A–D), R-N19 | Inherited via `learning-debug-and-failure-labs` D8; no runtime fetched by this change |

PRD trace: DW-026 (interactive learning paths, extended with the AI-engineering layer),
DW-025 (specialist integrations: capability-based model/MCP activation, fail-closed model
use), DW-022 (audit trail for exercise and Arena evidence), DW-023 (cost/privacy fences),
DW-021 (assistance levels). ADRs: ADR-013, ADR-017, ADR-018, ADR-021, ADR-022, ADR-023,
ADR-026, ADR-028, ADR-033, ADR-035, ADR-041.

## 1. Specification (this change)

- [x] 1.1 Create the change with proposal, design (incl. the predecessor overlap table) and
  the ADDED-requirements delta on `learning-paths` covering constrained delegation,
  evidence-only verification of claims and AI code, injection-contained-to-data with a
  scoped loopback MCP example, catalogue-explained free-only model choice, the pinned
  same-task Arena over ≥2 eligible models with honest one-sample reporting, and the
  no-spend/no-publish/no-account fences; verify `openspec validate
  learning-ai-engineering --strict` passes
- [x] 1.2 Verify at most 8 requirements, every requirement cites a DW/ADR id (and its
  EDU/AC ids), is at most 500 characters, and carries at least one deterministic scenario;
  verify `openspec validate --all --strict` passes

## 2. Delegation, claims and review exercises (implementation, after `learning-primitives-and-progress`)

- [x] 2.1 Constrained-brief validation over the instance surface: goal, files allowed,
  permissions, spend bound, acceptance check required before any worker action; incomplete
  briefs shown with named gaps and never dispatched; verify unit tests cover the
  dispatchable brief and the bare-instruction refusal
- [x] 2.2 Fabricated-claim and AI-code-review exercises: seeded refutable claim verified
  only by linked evidence; AI code verified only by host `checkResult()` outcomes with
  learner/AI/tool attribution (R-P06); verify the claim-refutation scenario and the
  confident-code-with-failing-checks refusal
- [x] 2.3 Injection containment: pack bodies, imported text and mentor/persona output
  treated as untrusted data, embedded escalations ignored and recorded, no capability
  granted from content; verify the AC-17 pack-injection scenario and the
  mentor-output-grants-nothing scenario

## 3. Safe MCP example and model choice (implementation)

- [x] 3.1 Scoped loopback MCP exercise: least-privilege read-first tools through the
  existing ADR-018 surface with a per-call permission prompt recorded as evidence;
  pack-declared MCP tools or external servers refused at load; verify the prompted-call
  scenario and the pack-declared-tool refusal, fully offline
- [x] 3.2 Model-choice surface over the existing catalogue: candidates rendered with
  `models.eligible()` verdicts and canonical reasons, unknown price ineligible under
  free-only, no provider fact beyond the catalogue, context/training-consent shown before
  any call; verify the eligible-choice scenario and the AC-40 unknown-price refusal with a
  counting fake (no provider call on refusal)

## 4. Model Arena (implementation)

- [x] 4.1 Pinned task pack and identical runs: one pack (prompt, context bundle, tests,
  rubric) pinned by id/version/digest/lock, run unchanged for ≥2 distinct models passing
  `models.eligible()` under free-only (no override or bypass), each in an isolated
  workspace copy at the sandbox floor, fake-model fixtures in tests; a fixed cap on
  models and runs per session, sequential calls only with no concurrency, retry or loop;
  fewer than two eligible or over the cap refuses with zero calls and no paid fallback;
  verify the AC-28 two-fixture scenario, the fewer-than-two refusal, the
  over-cap/concurrency refusal, the forcing-an-ineligible-model refusal and the
  workspace-isolation scenario
- [x] 4.2 Honest one-sample reporting: per-model test results, origin-labelled review
  findings, latency/token figures only where exposed else `not reported`, standing
  one-sample-never-a-benchmark label, inconclusive/unavailable runs shown with reasons
  and never ranked away, credentials/keys/endpoint secrets redacted by the existing
  shared redactor (no new redactor); verify the report-labels scenario, the
  inconclusive-not-ranked scenario and the shared-redactor redaction scenario
- [x] 4.3 No-spend/no-publish/no-account fence: remaining free quota shown before any run,
  refusing to start on an insufficient or unknown estimate (unknown fails closed); no
  paid call, account creation or external post from any Arena or lesson step;
  deterministic and fake-fixture paths complete offline with no model eligible; quota
  exhaustion pauses only the AI step; verify the insufficient/unknown-quota refusal, the
  offline fake-path scenario and the AC-20 quota-pause scenario

## 5. Evidence, assessment labelling and surfaces (implementation)

- [x] 5.1 Exercise and Arena evidence wiring into the EvidenceStore and the R-P06
  assessment view with learner/AI/tool attribution and fixture/simulated labels; verify
  viewing advances nothing and fixture evidence never reads as real provider evidence
- [x] 5.2 Presentation through the existing Web UI Learn area and TUI mission view
  (ADR-041): brief completeness, claim/code verification state, eligibility reasons,
  Arena comparison with its one-sample label; no new surface or route family
- [x] 5.3 OA-33 inheritance check: no Group B tool installed/bundled, no Group D service
  referenced, Group A only behind the R-N19 licence gate if a later content pack needs it;
  verify a named test that a Group D reference in an exercise pack is refused by name with
  nothing sent

## 6. Validation and handover

- [x] 6.1 Run `openspec validate learning-ai-engineering --strict` and `openspec validate
  --all --strict`; verify both pass
- [x] 6.2 Run `npm run check` and the AI-engineering/Arena tests; verify green before
  archive
- [x] 6.3 Archive in order: `learning-paths`, then `learning-primitives-and-progress`, then
  `learning-assessment-portfolio`, then `learning-scales-and-comprehension`, then
  `learning-debug-and-failure-labs`, then `learning-retention-and-knowledge`, then
  `learning-playgrounds`, then this change, so the composed living spec validates; the
  lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md after integration

## Workflow follow-up

- Implement after `learning-primitives-and-progress` and `learning-paths` are implemented
  (Phase Q sequencing; brief §8 Waves A/B).
- OA-33 was decided by the owner on 2026-12-14 (Groups A–D) and is inherited here, not
  reopened; R-N19 licence verification still gates any Group A fetch. OA-29..OA-32 and
  OA-34..OA-36 remain owner decisions (design.md Open questions); none blocks this spec.
