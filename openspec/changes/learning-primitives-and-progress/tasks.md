# Tasks

## 0. Traceability (brief §7 / AC ids → requirements)

| ID | Requirement in this delta |
|---|---|
| §7 primitives table | Packs compose from shared learning primitives |
| §7 validator/action rows; ECO-09 | Only host-reviewed validators and actions execute |
| §7.1 pin fields; AC-11 | A learning instance pins its pack and survives lifecycle events |
| §7.1 states; AC-42 (evidence-linked trail) | Instance lifecycle derives from primitive evidence |
| §7.1 progress rule; ECO-05 | Progress is computed from evidence, never activity counts |
| §7.2 assistance levels | Assistance levels govern guidance, never permissions |
| §7.2 independent mode; AC-29 | Independent mode disables in-app generative assistance honestly |
| §7.2 mentor/personas; AC-20 | Mentor and personas advise; only the controller acts |
| §7 Translation primitive; AC-30 | Locales map onto stable ids without resetting progress |
| AC-13 | Instance pinning (reinstall) + Progress storage (separate learner rows) |
| AC-15 | Locales requirement, offline scenario |
| AC-22 | Primitives requirement, prediction scenario |
| EDU-02 (scales), EDU-17, EDU-23 | Realised by later content on this runtime (design D2/D7) |

PRD trace: DW-026 (learning paths, extended), DW-021 (student accessibility),
DW-025 (host-reviewed operations), DW-022 (audit trail). ADRs: ADR-013, ADR-017,
ADR-021, ADR-022, ADR-028, ADR-041 (relies on ADR-026, ADR-035 as implemented).

## 1. Specification (this change)

- [x] 1.1 Create the change with proposal, design (incl. the `learning-paths` overlap
  table) and the ADDED-requirements delta on `learning-paths` covering shared
  primitives, host-only execution, instance pinning/lifecycle, evidence-derived
  progress storage, assistance levels incl. honest `independent`, mentor/persona
  boundaries and locale mapping; verify `openspec validate
  learning-primitives-and-progress --strict` passes
- [x] 1.2 Verify every requirement cites a PRD/ADR id, is at most 500 characters, and
  carries at least one deterministic scenario; verify
  `openspec validate --all --strict` passes

## 2. Primitive loader and instance store (implementation, after `learning-paths`)

- [x] 2.1 Primitive schemas/validator in the learning runtime module (closed kinds,
  stable ids, reference/cycle checks, bounds shared with R-Q01, pack-relative paths);
  verify unit tests cover unknown kind/reference, cycle refusal and the AC-22
  prediction-before-fixture recording with a stub validator
- [x] 2.2 Host-only execution seam: `validator-ref`/`action-ref` resolution to
  registered checks and host-reviewed operations, `playground` allowlist with text
  alternative, lab sandbox-level admission (blocked below required level); verify
  tests cover arbitrary-JS refusal and the reduced-isolation lab block
  (R-Q04b, 726fbba5: `primitives-exec.ts` over the landed `REGISTERED_CHECKS`/
  `runRegisteredCheck` and sandbox `levels()` seams; task 2.1's loader had not
  landed at base 1c37f55, so the seam defines its own minimal ref-body shapes
  and adapts to the landed seams per the task instruction — 14 tests in
  `primitives-exec.test.ts`: arbitrary-JS refused, unregistered refs refused,
  allowlisted playground + text alternative, L1/L2-below-level lab blocked;
  review corrections: playground allowlist now consumed from the 2.1 loader's
  `PLAYGROUND_COMPONENTS`, single source of truth; and, after 2.1 landed, the
  seam consumes the loader's validated `{ ref }` bodies directly with
  check params / action input host-supplied in deps (pack data never carries
  params, input or code) — the duplicate `ValidatorRefBody`/`ActionRefBody`
  exports that broke the barrel typecheck are gone, one name one shape)
- [x] 2.3 Instance/attempt/hint-event tables via a forward-only Store migration
  (ADR-017): pin fields (pack/version/digest/lock/locale/goals/assistance/project/
  branch/rubric/checkpoint), lifecycle derivation, `needs-reassessment` propagation;
  verify tests cover checkpoint-complete, undermined-completion and failed-attempt
  scenarios against a real temporary Store

## 3. Assistance, mentor boundaries and locales (implementation)

- [x] 3.1 Assistance levels as recorded per-attempt policy: level switching preserves
  progress and never touches sandbox/spend/permissions; `independent` makes zero
  provider calls while deterministic checks run; verify tests with a counting fake
  model (AC-29 scenario and the level-switch scenario)
  (R-Q04d, 39f4feaf: `assistance.ts` over the landed 2.3 instance store and the
  mentor port — the five §7.2 levels as guidance-only policies (no
  sandbox/spend/permission/eligibility field exists to widen), `switchLevel`
  mutating only the recovery checkpoint (progress/evidence/attempt rows and the
  creation pin untouched, proven row-deep), `independent` refusing every
  generative ask before the model seam with the honest in-app-only label while
  `runValidatorRef` runs deterministic checks through the host-only seam at
  every level, `challenge` withholding walkthroughs until an attempt is
  recorded, and per-attempt history carrying level + cumulative hint depth;
  10 tests in `assistance.test.ts` incl. the counting-fake AC-29 zero-call
  proof and the level-switch scenario; `npm run check` green)
- [x] 3.2 Mentor/persona wiring on the settled `learning-paths` contract: eligible-only
  inference, labelled scripted fallback, quota pause at checkpoint with deterministic
  continuation and no paid fallback; verify AC-20 and scripted-persona scenarios with
  no-inference fakes (R-Q04e, 76003de3: `mentor-wiring.ts` — `createPersonaWiring`
  over one injected generate seam: first `eligible()` candidate only, paid/limit-paused
  never called, provider rejection pauses with the labelled `scripted-persona`
  fallback and no second route; persona = authored scripted dialogue (normalised
  match, zero calls) or the shared mentor under a persona brief, `proposalOnly`,
  no agent/routing surface; mentor hints reuse the settled `createMentor` ladder
  with `servedBy: model|scripted-fallback`; `mentorPausedAtCheckpoint` snapshots
  the instance checkpoint read-only (row byte-identical after pause) with
  evidence-derived continuation. 13 tests in `mentor-wiring.test.ts` with
  counting fakes: AC-20 quota pause (zero calls, checkpoint preserved,
  deterministic primitives still verify), scripted-persona fallback with no
  inference, eligible-only routing. Typecheck clean; neighbours
  (mentor/interview/offline/instances) 51 pass; openspec strict valid)
- [x] 3.3 Locale overlays keyed by stable primitive id with per-primitive labelled
  fallback; verify AC-30 (switch keeps ids/progress, no duplicate base) and AC-15
  (offline deterministic run, stale-cache label) scenarios
  (R-Q04f, b4b0fe30: `locale-overlays.ts` — `validateLocaleOverlay` keys
  localized bodies by stable primitive id against the base pack (bodies
  validated through the 2.1 loader's `validateBody`; executable bodies,
  unknown/duplicate ids, wrong base and behavioural drift — question
  `responseType`/`validatorRef`, playground `component` — refused at field
  paths; ref-carrying primitives are locale-neutral and cannot be overlaid);
  `resolveLocaleView` resolves each primitive as `localized` / labelled
  base-locale `fallback` / `base` with `missingTranslationIds` naming every
  untranslated primitive, and offline (`online: false`) labels cached
  metadata stale and marks only network activities unavailable (AC-15);
  `switchLocale` mutates only the recovery checkpoint `displayLocale` —
  creation pin (incl. its locale), rubric version, evidence/attempt/hint
  rows and pinned primitives untouched (AC-30, proven row-deep against a
  real temporary Store; no second copy of the base pack is installed);
  `runDeterministicValidator` runs registered checks identically in every
  locale/offline through the host-only seam. 12 tests in
  `locale-overlays.test.ts`; neighbours 74 pass; typecheck + boundaries
  green; openspec strict valid)
- [x] 3.4 Durability suite: restart, app-update migration, pack remove+reinstall
  (AC-13), project relocation and quota exhaustion restore the instance at the same
  next eligible activity; verify against the turtle-speed deterministic test set (no
  paid calls, no network)
  (R-Q04g, e4a5005c: `durability.ts` — read-only `restoreInstance` over the landed
  instance port (derivation recomputed from evidence rows, pin never re-written)
  plus `runDurabilitySuite`: all five disruptions green on real temporary
  Store/project fixtures, each restoring the same next eligible activity
  (`git-basics.commit`) with progress/evidence intact and zero provider attempts
  asserted; relocation reported with both paths and pin untouched, mismatched
  reinstall digest flagged with the pin byte-identical (AC-11), undermined/
  awaiting evidence flagged honestly. 11 tests in `durability.test.ts` incl. the
  AC-13 remove+reinstall case; neighbours (instances/mentor-wiring/assistance)
  green; typecheck and boundary check clean)

## 4. Validation and handover

- [x] 4.1 Run `openspec validate learning-primitives-and-progress --strict` and
  `openspec validate --all --strict`; verify both pass — architect tail (2026-12-15): both strict-valid; `--all --strict` 74/74 at `4fb6e44`
- [x] 4.2 Run `npm run check` and the runtime tests; verify green before archive — architect tail (2026-12-15): `npm run check` green at `4fb6e44` (3222 tests, 3193 pass / 0 fail / 29 skipped, boundaries ok); learning glob 293/293
- [x] 4.3 Archive in order: `learning-paths`, then this change, then
  `learning-assessment-portfolio`, so the composed living spec validates; the lead
  architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md after integration — architect tail (2026-12-15): `learning-paths` and this change archived in order (0.2 OA-27 gate carried explicitly in the archived `learning-paths` tasks); `learning-assessment-portfolio` remains open (its §2–§4 build tasks are unbuilt — not an archive candidate yet); status/handover updated in the same checkpoint

## Workflow follow-up

- Implement after `learning-paths` is implemented and the Web UI/TUI owner-acceptance
  gate clears (LEARNING-EXPANSION-PLAN §3a sequencing).
- OA-29..OA-36 remain owner decisions (design.md Open questions); none is decided here
  and none blocks this spec.
