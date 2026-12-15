# Tasks

## 0. Traceability (brief §8 EDU ids + §7 → requirements)

| ID | Requirement in this delta |
|---|---|
| EDU-02 (three scales) | Three scales compose over one primitive set |
| EDU-06 (PRIMM comprehension); AC-22 | Comprehension follows Predict–Run–Investigate–Modify–Make |
| EDU-06 (contextual exercises from actual project code) | Comprehension works on a copy of the learner's code |
| EDU-12 (CS fundamentals embedded in projects) | CS fundamentals are embedded in project work |
| EDU-13 (professional productivity) | Professional skills use scratch workspaces and validated commands |
| EDU-02/EDU-06 checking; AC-19 | Every scale activity is checked only at the sandbox floor |
| AC-15, AC-20 (offline/quota); product-evidence cap | Evidence, assistance and assessment rules hold at every scale |
| AC-42 (evidence-linked trail) | Three scales requirement, one-of-each scenario |

PRD trace: DW-026 (interactive learning paths, extended), DW-025 (host-reviewed operations),
DW-022 (audit trail), DW-021 (student accessibility), DW-023 (free-only, local-first). ADRs:
ADR-013, ADR-017, ADR-021, ADR-022, ADR-023, ADR-028, ADR-041 (relies on ADR-026, ADR-035 as
implemented). Siblings referenced, never restated: `learning-paths`,
`learning-primitives-and-progress`, `learning-assessment-portfolio`,
`pack-manifest-and-compatibility` (R-Q01), `pack-trust-boundaries` (R-Q03).

## 1. Specification (this change)

- [x] 1.1 Create the change with proposal, design (incl. the sibling overlap table) and the
  ADDED-requirements delta on `learning-paths` covering the three scales, PRIMM comprehension
  (including prediction-before-fixture and copy-based workspaces), project-embedded CS
  fundamentals, scratch-based professional productivity, sandbox-floor checking and the
  inherited evidence/assistance/assessment rules; verify
  `openspec validate learning-scales-and-comprehension --strict` passes
- [x] 1.2 Verify every requirement cites a PRD/ADR id, is at most 500 characters, and carries
  at least one deterministic scenario; verify `openspec validate --all --strict` passes

## 2. Scale metadata and PRIMM protocol (implementation, after `learning-primitives-and-progress`)

- [x] 2.1 Scale declarations (`challenge`/`lab`/`mission`) in the primitive loaders and
  instance records: advisory estimate stored/displayed, never an input to progress; verify
  tests cover one-of-each-scale on the shared lifecycle and the estimate-never-moves-progress
  scenarios — R-Q08a1 (e84d7e84): `LEARNING_SCALES`/`scale`/`estimateMinutes` on
  `PrimitivePack` (unknown refused fail-closed at `scale`; estimate refused without a
  scale), instance pin carries both beside the pack version in the migration-22
  checkpoint JSON (no new migration; `samePin` treats scale change as a version
  conflict), derived view surfaces `{minutes, advisory: true}` while `derive()` never
  reads either; `packages/devweft/src/learning/scales.test.ts` (13 tests) covers
  one-of-each-scale on the shared lifecycle and estimate-never-moves-progress
  (identical derivation at estimates 1/30/100000)
- [x] 2.2 PRIMM exercise composition (prediction question → host-reviewed fixture →
  reflection → modify → make-variation) with per-step evidence records; verify tests cover
  prediction-before-run (AC-22), explain/modify/make evidence and the missing-step scenario
- [x] 2.3 Exercise workspace copies: chosen project code copied into a disposable workspace,
  explicit learner apply for variations, reset discards workspace only; verify tests cover
  byte-identical project after modify, source-linked evidence and reset isolation

## 3. Fundamentals, productivity skills and floor checking (implementation)

- [x] 3.1 Project-linked CS-fundamentals exercises (code/SQL/algorithm) with explanation,
  host-reviewed test over the exercise copy and optional deeper study; verify tests cover
- [x] 3.2 Scratch-workspace professional-skills exercises (terminal/Git/editor-debugger)
  with validated commands and per-platform variants or labelled unavailable steps; verify
  tests cover the Git-conflict scratch lab, validated-command checks and the platform
  alternative scenario, with real repositories untouched — R-Q08a5 (ebde7661):
  `packages/devweft/src/learning/professional-skills.ts` (+ `-platforms.ts` vocabulary
  split) + `professional-skills.test.ts` (8 tests): real scratch git conflict lab
  (planted conflict resolved, staged and committed in scratch only; real repository
  byte-identical via `treeFingerprint`), host allowlist refusing push/remote/`git -c`/
  absolute/`..`/shell shapes before any execution (counting-runner proof),
  effect checks failing with what was checked and why, win32 variant running instead
  of POSIX `ls` while a POSIX-only step is labelled unavailable (never faked, never
  silently skipped), reset discarding only the scratch workspace
- [x] 3.3 Sandbox-floor enforcement for every scale activity (runners L1 / validators L2, no
  L0 fallback, missing interpreter refused without download): verify tests cover AC-19
  refusal, missing-runtime refusal and pack-code refusal at load (R-Q03 scenarios) —
  R-Q08a6 (adb46f52): `packages/devweft/src/learning/scale-floor.ts` is the fail-closed
  server-side admission gate composing over the settled primitives-exec seam
  (`requiredSandboxLevelFor` runners/labs/actions=L1, validators=L2 sealed; declared
  levels honoured only at/above the floor, so an L0-declared lab still requires L1;
  `admitScaleActivity`/`admitScaleLab` refuse naming the required level with the
  authored deterministic alternative kept, never downgrading to L0; runtime presence
  is probed only via the injected `runtimePresent` seam — Group B names
  `install X to unlock`, Group A names the runtime, no probe or a throwing probe
  refuses, and there is no download/install/network path anywhere; `admitScalePack`
  re-checks pack code at any depth incl. string-body posing, beside the loader's
  load-time refusal; `runScaleValidatorRef`/`runScaleActionRef` admit at the floor
  before delegating to `resolveValidatorRef`/`resolveActionRef`, so below-floor
  refusals start no process and invoke no host operation). Exported from
  `learning/index.ts`; `scale-floor.test.ts` (20 tests) covers AC-19 refusal,
  validator-below-L2 refusal, L0-only-host honesty, missing-runtime (Group A/B,
  no-probe, throwing-probe), below-floor counting-seam proofs, and pack-code
  refusal at load (validator + on-disk loader) and at admission re-check

## 4. Validation and handover

- [x] 4.1 Run `openspec validate learning-scales-and-comprehension --strict` and
  `openspec validate --all --strict`; verify both pass
- [x] 4.2 Run `npm run check` and the runtime tests; verify green before archive
  Evidence (lead architect @ ea43127): `openspec validate <change> --strict` clean; full `npm run check` already green at 77fa0bb (3579 tests, 3550 pass, 0 fail, 29 skipped) with no code change since the wave-20 integration; this change's targeted runtime tests re-verified green in the same run.
- [ ] 4.3 Archive in order: `learning-paths`, then `learning-primitives-and-progress`, then
  `learning-assessment-portfolio`, then this change, so the composed living spec validates;
  the lead architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md after integration

## Workflow follow-up

- Implement after `learning-primitives-and-progress` is implemented and the Web UI/TUI
  owner-acceptance gate clears (LEARNING-EXPANSION-PLAN §3a sequencing).
- OA-29..OA-32 and OA-34..OA-36 remain owner decisions (design.md Open questions); none is
  decided here and none blocks this spec. OA-33 decided 2026-12-14: Group A runtimes are
  optional packs passing the licence gate (R-N19), Group B is detect-only, Group C is
  sandbox-only, Group D is refused — see design.md.
