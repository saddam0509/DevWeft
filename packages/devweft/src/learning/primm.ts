// PRIMM exercise composition (learning-scales-and-comprehension task 2.2,
// DW-026/DW-022; EDU-06; AC-22; ADR-026/041; scales design D3): the fixed
// Predict–Run–Investigate–Modify–Make protocol composed from the settled
// R-Q04 primitives and seams — a `prediction` question, its host-reviewed
// `validator-ref` fixture (resolved only through primitives-exec's
// `resolveValidatorRef`, so no pack code ever runs), a `reflection`
// recorded through the explain-back seam's verbatim learner-text rule when
// one is configured, and `challenge` primitives for the modification and
// the make-a-variation. Each step writes its own evidence record.
//
// Ordering is enforced by the composition, not by convention (AC-22): the
// fixture cannot run until a prediction is recorded, every evidence stamp
// is strictly increasing within the exercise (a monotonic stamp over the
// injected clock, so a constant or coarse clock cannot collapse the
// prediction-before-run order), and steps record only in protocol order.
// Recorded steps are immutable; a missing step keeps comprehension open
// with the step named and prior evidence preserved — never fabricated.
//
// Boundary: this module records evidence only. The disposable exercise
// workspace and the explicit learner apply for variations are task 2.3's
// seam (scales requirement "Comprehension works on a copy…"); the
// modification/variation strings recorded here are learner evidence text.
import type { CheckRunContext, RegisteredCheckParams } from './checks.ts';
import type { ExplainBack, SubmitExplainBackInput } from './explain-back.ts';
import {
  resolveValidatorRef,
  type HostValidator,
  type ValidatorRefOutcome,
} from './primitives-exec.ts';
import type {
  Primitive,
  PrimitivePack,
  QuestionBody,
  ValidatorRefBody,
} from './primitives.ts';

/** The fixed PRIMM protocol steps, in order (design D3). */
export const PRIMM_STEPS = ['predict', 'run', 'investigate', 'modify', 'make'] as const;

export type PrimmStep = (typeof PRIMM_STEPS)[number];

/** The primitive composition one exercise binds (design D3): five stable ids. */
export interface PrimmExerciseSpec {
  exerciseId: string;
  /** `question` primitive with responseType `prediction` and a `validatorRef`. */
  predictionQuestionId: string;
  /** `reflection` primitive the investigation step records against. */
  reflectionId: string;
  /** `challenge` primitive the modification step records against. */
  modifyId: string;
  /** `challenge` primitive the make-a-variation step is checked against. */
  makeId: string;
}

/** Why a PRIMM operation refused — closed set, stable for callers/tests. */
export type PrimmRefusalReason =
  | 'invalid-composition'
  | 'invalid-input'
  | 'out-of-order'
  | 'step-already-recorded'
  | 'empty-step'
  | 'fixture-refused';

/** Outcome of a PRIMM step operation: a value, or an honest refusal. */
export type PrimmOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: PrimmRefusalReason; detail: string };

// --- per-step evidence records -----------------------------------------------

export interface PrimmPredictionEvidence {
  step: 'predict';
  primitiveId: string;
  /** The learner's prediction, verbatim (never trimmed or normalised). */
  prediction: string;
  recordedAt: number;
}

export interface PrimmRunEvidence {
  step: 'run';
  /** The `validator-ref` primitive that produced the outcome. */
  primitiveId: string;
  /** Host check id the fixture resolved to (e.g. `tests-pass`). */
  checkRef: string;
  passed: boolean;
  detail: string;
  recordedAt: number;
}

export interface PrimmInvestigationEvidence {
  step: 'investigate';
  primitiveId: string;
  /** The learner's explanation in their own words, verbatim. */
  learnerText: string;
  /** Explain-back record id when the reflection went through that seam. */
  explainBackId: string | null;
  recordedAt: number;
}

export interface PrimmModificationEvidence {
  step: 'modify';
  primitiveId: string;
  /** The learner's recorded modification (evidence text; task 2.3 owns files). */
  modification: string;
  recordedAt: number;
}

export interface PrimmMakeAttemptEvidence {
  step: 'make';
  primitiveId: string;
  /** The make-a-variation, verbatim. */
  variation: string;
  /** 1-based attempt number within this exercise. */
  attempt: number;
  passed: boolean;
  detail: string;
  recordedAt: number;
}

/** The full per-step evidence trail of one exercise. */
export interface PrimmRecord {
  exerciseId: string;
  prediction: PrimmPredictionEvidence | null;
  run: PrimmRunEvidence | null;
  investigation: PrimmInvestigationEvidence | null;
  modification: PrimmModificationEvidence | null;
  /** Every make attempt, in order; a failed attempt never erases a later pass. */
  makeAttempts: PrimmMakeAttemptEvidence[];
}

/** Comprehension assessment over the recorded evidence (scenario: missing step). */
export interface PrimmAssessment {
  complete: boolean;
  satisfiedSteps: PrimmStep[];
  missingSteps: PrimmStep[];
}

export interface PrimmExerciseDeps {
  /** Host check context the fixture/make validators run over (host-supplied). */
  checkContext: CheckRunContext;
  /** Host-supplied check params for the fixture; never pack data. */
  validatorParams?: RegisteredCheckParams | undefined;
  /** Extra host-registered validators the fixture ref may resolve to. */
  validators?: readonly HostValidator[] | undefined;
  /** Explain-back seam for the reflection step; absent = verbatim record only. */
  explainBack?: ExplainBack | undefined;
  /** Injectable clock (epoch ms); default `Date.now`. Stamps stay monotonic. */
  now?: (() => number) | undefined;
}

/** The exercise port: steps record in protocol order or refuse honestly. */
export interface PrimmExercise {
  recordPrediction(input: { prediction: string }): PrimmOutcome<PrimmRecord>;
  runFixture(): Promise<PrimmOutcome<PrimmRecord>>;
  recordInvestigation(input: {
    learnerText: string;
    /** Explain-back submission fields (id, candidates, eligibility, checks). */
    reflection?: Omit<SubmitExplainBackInput, 'learnerText'> | undefined;
  }): Promise<PrimmOutcome<PrimmRecord>>;
  recordModification(input: { modification: string }): PrimmOutcome<PrimmRecord>;
  recordMake(input: { variation: string }): Promise<PrimmOutcome<PrimmRecord>>;
  assess(): PrimmAssessment;
  snapshot(): PrimmRecord;
}

export type PrimmBuildOutcome =
  | { status: 'ready'; exercise: PrimmExercise }
  | { status: 'refused'; reason: PrimmRefusalReason; detail: string };

function refused<T>(reason: PrimmRefusalReason, detail: string): PrimmOutcome<T> {
  return { status: 'refused', reason, detail };
}

function buildRefused(detail: string): PrimmBuildOutcome {
  return { status: 'refused', reason: 'invalid-composition', detail };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Build one PRIMM exercise from a validated primitive pack and a spec
 * binding the five protocol primitives. The binding is re-checked
 * fail-closed (a hand-built pack that skipped the loader still cannot
 * compose a dishonest exercise): the prediction question must be a
 * `prediction` question naming a `validator-ref` fixture, the reflection
 * must be a `reflection`, and modify/make must be `challenge`s — all five
 * ids distinct.
 */
export function createPrimmExercise(
  pack: PrimitivePack,
  spec: PrimmExerciseSpec,
  deps: PrimmExerciseDeps,
): PrimmBuildOutcome {
  const rawPack: unknown = pack;
  if (!isRecord(rawPack) || !Array.isArray(rawPack['primitives'])) {
    return buildRefused('PRIMM exercise needs a primitive pack with a primitives list');
  }
  if (!isRecord(spec) || !isNonEmptyString(spec.exerciseId)) {
    return buildRefused('PRIMM exercise needs a non-empty exerciseId');
  }
  const bindings: Array<{ field: keyof PrimmExerciseSpec; kind: string }> = [
    { field: 'predictionQuestionId', kind: 'question' },
    { field: 'reflectionId', kind: 'reflection' },
    { field: 'modifyId', kind: 'challenge' },
    { field: 'makeId', kind: 'challenge' },
  ];
  const boundIds = new Set<string>();
  const bound = new Map<string, Primitive>();
  for (const { field, kind } of bindings) {
    const id = spec[field];
    if (!isNonEmptyString(id)) return buildRefused(`PRIMM spec ${field} must be a non-empty primitive id`);
    if (boundIds.has(id)) return buildRefused(`PRIMM spec binds primitive "${id}" to more than one step; each step names its own primitive`);
    boundIds.add(id);
    const primitive = pack.primitives.find((p) => p.id === id);
    if (primitive === undefined) return buildRefused(`PRIMM spec ${field} "${id}" is not in pack "${pack.id}"`);
    if (primitive.kind !== kind) {
      return buildRefused(`PRIMM ${field} "${id}" is a ${primitive.kind}, not a ${kind}; the ${kind} step cannot record against it`);
    }
    bound.set(field, primitive);
  }

  const question = bound.get('predictionQuestionId') as Primitive;
  const questionBody = question.body as QuestionBody;
  if (questionBody.responseType !== 'prediction') {
    return buildRefused(`PRIMM prediction question "${question.id}" is responseType "${String(questionBody.responseType)}", not "prediction"; the predict step records before the fixture runs (AC-22)`);
  }
  if (!isNonEmptyString(questionBody.validatorRef)) {
    return buildRefused(`PRIMM prediction question "${question.id}" declares no validatorRef fixture; the run step has no host-reviewed fixture to reveal`);
  }
  const fixture = pack.primitives.find((p) => p.id === questionBody.validatorRef);
  if (fixture === undefined) {
    return buildRefused(`PRIMM prediction question "${question.id}" names unknown validator fixture "${questionBody.validatorRef}"`);
  }
  if (fixture.kind !== 'validator-ref') {
    return buildRefused(`PRIMM fixture "${fixture.id}" is a ${fixture.kind}, not a validator-ref; only a host-reviewed fixture may reveal the outcome`);
  }
  if (boundIds.has(fixture.id)) {
    return buildRefused(`PRIMM fixture "${fixture.id}" is also bound to another step; each step names its own primitive`);
  }
  const fixtureBody = fixture.body as ValidatorRefBody;
  if (!isNonEmptyString(fixtureBody?.ref)) {
    return buildRefused(`PRIMM fixture "${fixture.id}" names no host validator ref`);
  }
  const fixturePrimitive = fixture;
  const fixtureRef = fixtureBody.ref;

  const reflection = bound.get('reflectionId') as Primitive;
  const modify = bound.get('modifyId') as Primitive;
  const make = bound.get('makeId') as Primitive;

  const now = deps.now ?? Date.now;
  // Monotonic stamps: strictly increasing within the exercise even under a
  // constant/coarse injected clock, so prediction < run holds structurally.
  let lastStamp = 0;
  const stamp = (): number => {
    const t = now();
    const base = typeof t === 'number' && Number.isFinite(t) ? t : 0;
    const issued = Math.max(base, lastStamp);
    lastStamp = issued + 1;
    return issued;
  };

  const record: PrimmRecord = {
    exerciseId: spec.exerciseId,
    prediction: null,
    run: null,
    investigation: null,
    modification: null,
    makeAttempts: [],
  };

  const snapshot = (): PrimmRecord => structuredClone(record);

  const ok = (): PrimmOutcome<PrimmRecord> => ({ status: 'ok', value: snapshot() });

  const missingBefore = (step: PrimmStep): PrimmStep[] => {
    const prior = PRIMM_STEPS.slice(0, PRIMM_STEPS.indexOf(step));
    return prior.filter((s) => !satisfied(s));
  };

  const satisfied = (step: PrimmStep): boolean => {
    switch (step) {
      case 'predict': return record.prediction !== null;
      case 'run': return record.run !== null;
      case 'investigate': return record.investigation !== null;
      case 'modify': return record.modification !== null;
      case 'make': return record.makeAttempts.some((a) => a.passed);
    }
  };

  const orderRefusal = <T,>(step: PrimmStep, verb: string): PrimmOutcome<T> => {
    const missing = missingBefore(step);
    return refused(
      'out-of-order',
      `${verb} cannot come before ${missing.join(' and ')}: record the missing step${missing.length === 1 ? '' : 's'} first (missing steps: ${missing.join(', ')}); no evidence was recorded`,
    );
  };

  async function runHostFixture(): Promise<ValidatorRefOutcome> {
    return resolveValidatorRef(
      { ref: fixtureRef },
      { checkContext: deps.checkContext, params: deps.validatorParams, validators: deps.validators },
    );
  }

  function recordPrediction(input: { prediction: string }): PrimmOutcome<PrimmRecord> {
    if (record.prediction !== null) {
      return refused('step-already-recorded', `prediction for exercise "${spec.exerciseId}" is already recorded; the first prediction stands (AC-22)`);
    }
    if (typeof input?.prediction !== 'string') {
      return refused('invalid-input', 'recordPrediction needs the learner prediction as a string');
    }
    if (input.prediction.trim() === '') {
      return refused('empty-step', 'an empty prediction cannot start a PRIMM exercise; record what you think the code will do');
    }
    // AC-22: the prediction is recorded — stamped now — before any run
    // outcome can exist in this exercise.
    record.prediction = {
      step: 'predict',
      primitiveId: question.id,
      prediction: input.prediction,
      recordedAt: stamp(),
    };
    return ok();
  }

  async function runFixture(): Promise<PrimmOutcome<PrimmRecord>> {
    if (record.prediction === null) return orderRefusal('run', 'the run fixture');
    if (record.run !== null) {
      return refused('step-already-recorded', `the fixture for exercise "${spec.exerciseId}" has already run; its outcome is immutable evidence`);
    }
    const outcome = await runHostFixture();
    if (!outcome.ok) {
      return refused('fixture-refused', `the host-reviewed fixture refused to run (${outcome.reason}: ${outcome.detail}); no outcome was revealed and the recorded prediction stands`);
    }
    record.run = {
      step: 'run',
      primitiveId: fixturePrimitive.id,
      checkRef: outcome.ref,
      passed: outcome.result.passed,
      detail: outcome.result.detail,
      recordedAt: stamp(),
    };
    return ok();
  }

  async function recordInvestigation(input: {
    learnerText: string;
    reflection?: Omit<SubmitExplainBackInput, 'learnerText'> | undefined;
  }): Promise<PrimmOutcome<PrimmRecord>> {
    if (record.investigation !== null) {
      return refused('step-already-recorded', `the investigation for exercise "${spec.exerciseId}" is already recorded; learner text is immutable once stored`);
    }
    if (missingBefore('investigate').length > 0) return orderRefusal('investigate', 'the investigation');
    if (typeof input?.learnerText !== 'string') {
      return refused('invalid-input', 'recordInvestigation needs the learner explanation as a string');
    }
    if (input.learnerText.trim() === '') {
      return refused('empty-step', 'an empty explanation cannot complete the investigate step; explain the observed behaviour in your own words');
    }
    let explainBackId: string | null = null;
    if (deps.explainBack && input.reflection) {
      // Deterministic explain-back path: the learner text is stored
      // verbatim by that seam (labelled, immutable) before we record here.
      const submitted = await deps.explainBack.submitExplainBack({
        ...input.reflection,
        learnerText: input.learnerText,
      });
      if (submitted.status === 'refused') {
        return refused(
          submitted.reason === 'duplicate-id' ? 'step-already-recorded' : 'invalid-input',
          `the explain-back seam refused the reflection (${submitted.reason}: ${submitted.detail}); no investigation evidence was recorded`,
        );
      }
      explainBackId = submitted.record.id;
    }
    record.investigation = {
      step: 'investigate',
      primitiveId: reflection.id,
      learnerText: input.learnerText,
      explainBackId,
      recordedAt: stamp(),
    };
    return ok();
  }

  function recordModification(input: { modification: string }): PrimmOutcome<PrimmRecord> {
    if (record.modification !== null) {
      return refused('step-already-recorded', `the modification for exercise "${spec.exerciseId}" is already recorded`);
    }
    if (missingBefore('modify').length > 0) return orderRefusal('modify', 'the modification');
    if (typeof input?.modification !== 'string') {
      return refused('invalid-input', 'recordModification needs the modification as a string');
    }
    if (input.modification.trim() === '') {
      return refused('empty-step', 'an empty modification cannot satisfy the modify step; describe the change you made to the exercise copy');
    }
    record.modification = {
      step: 'modify',
      primitiveId: modify.id,
      modification: input.modification,
      recordedAt: stamp(),
    };
    return ok();
  }

  async function recordMake(input: { variation: string }): Promise<PrimmOutcome<PrimmRecord>> {
    if (missingBefore('make').length > 0) return orderRefusal('make', 'the make-a-variation');
    if (typeof input?.variation !== 'string') {
      return refused('invalid-input', 'recordMake needs the variation as a string');
    }
    if (input.variation.trim() === '') {
      return refused('empty-step', 'an empty variation cannot satisfy the make step; describe the variation you built');
    }
    const outcome = await runHostFixture();
    if (!outcome.ok) {
      return refused('fixture-refused', `the exercise validator refused the variation (${outcome.reason}: ${outcome.detail}); no make attempt was recorded`);
    }
    record.makeAttempts.push({
      step: 'make',
      primitiveId: make.id,
      variation: input.variation,
      attempt: record.makeAttempts.length + 1,
      passed: outcome.result.passed,
      detail: outcome.result.detail,
      recordedAt: stamp(),
    });
    return ok();
  }

  function assess(): PrimmAssessment {
    const satisfiedSteps = PRIMM_STEPS.filter(satisfied);
    const missingSteps = PRIMM_STEPS.filter((s) => !satisfied(s));
    return { complete: missingSteps.length === 0, satisfiedSteps, missingSteps };
  }

  const exercise: PrimmExercise = {
    recordPrediction,
    runFixture,
    recordInvestigation,
    recordModification,
    recordMake,
    assess,
    snapshot,
  };
  return { status: 'ready', exercise };
}
