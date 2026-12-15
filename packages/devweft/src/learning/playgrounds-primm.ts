// Playground PRIMM composition (learning-playgrounds task 2.2, DW-026/DW-022;
// EDU-03/EDU-06; AC-22; ADR-026/041; playgrounds design D3): the settled
// PRIMM protocol (`primm.ts`, Predict–Run–Investigate–Modify–Make over the
// primitive/checker seams) composed over the 2.1 playground loop
// (`playgrounds.ts` five-action session). PRIMM is reused unchanged — no
// playground-local protocol — and the composition adds only the playground
// seam rules D3 fixes:
//
// - The playground `predict` action is the PRIMM prediction step: the
//   learner's prediction is recorded before any host-reviewed run reveals
//   the transition outcome. `run()` refuses `missing-prediction` (naming
//   the predict step) until a prediction exists in BOTH seams, so the
//   outcome state is never reached early. `observe`/viewing satisfies
//   nothing: it delegates to the session's observe, which writes no
//   progress, and the PRIMM record stays prediction-free.
// - Pack notebook/starter cells are learner-editable data: shown
//   unexecuted, and run only on an explicit learner action inside the
//   frame — never automatically on open, step or reset. An explicit cell
//   run is still gated on a recorded prediction (its output is an outcome
//   reveal). Editing a cell returns it to unexecuted data with no result.
// - `modify`/`make` land in the disposable playground state only, and only
//   after the preceding PRIMM steps record (the composition delegates the
//   order check to `primm.ts`); a placeheld step refuses naming the
//   missing step with prior evidence preserved. Make attempts are checked
//   by the exercise's host-reviewed validator fixture (the `primm.ts`
//   `recordMake` seam); a failed attempt keeps comprehension open.
//
// Boundary: this module records evidence and drives the injected session;
// it executes no pack code and touches no project file (task 4.1 owns the
// L2 re-run authority for browser-reported output; here the fixture is the
// existing host-reviewed validator seam). Deterministic and offline.
import type {
  PlaygroundActionOutcome,
  PlaygroundEvidenceRecord,
  PlaygroundObservation,
  PlaygroundRefusalReason,
  PlaygroundSession,
  PlaygroundSnapshot,
} from './playgrounds.ts';
import {
  createPrimmExercise,
  type PrimmAssessment,
  type PrimmExercise,
  type PrimmExerciseDeps,
  type PrimmExerciseSpec,
  type PrimmOutcome,
  type PrimmRecord,
  type PrimmRefusalReason,
  type PrimmStep,
} from './primm.ts';
import type { PrimitivePack } from './primitives.ts';

/** One pack-authored notebook/starter cell: learner-editable data (D3). */
export interface PlaygroundStarterCell {
  id: string;
  /** The cell source as shipped; shown unexecuted until explicitly run. */
  source: string;
  /** Authored expected output revealed only by an explicit learner run. */
  expectedOutput?: string | undefined;
}

/** A starter cell's recorded state: data until explicitly executed. */
export interface PlaygroundCellState {
  id: string;
  source: string;
  executed: boolean;
  /** The revealed output, only after an explicit post-prediction run. */
  output: string | null;
}

/** Why a composition operation refused — closed set, stable for callers. */
export type PlaygroundPrimmRefusalReason =
  | PrimmRefusalReason
  | PlaygroundRefusalReason
  | 'missing-prediction'
  | 'cell-not-explicit'
  | 'unknown-cell'
  | 'invalid-composition'
  | 'invalid-input';

/** Outcome of a composition operation: a value, or an honest refusal. */
export type PlaygroundPrimmOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: PlaygroundPrimmRefusalReason; detail: string };

/** The composed snapshot: playground session, PRIMM record, cell states. */
export interface PlaygroundPrimmSnapshot {
  playground: PlaygroundSnapshot;
  primm: PrimmRecord;
  cells: PlaygroundCellState[];
}

/**
 * The composition port: PRIMM steps over the playground loop. `run` and
 * `runStarterCell` reveal outcomes and require a recorded prediction first;
 * `observe` never satisfies any step.
 */
export interface PlaygroundPrimm {
  recordPrediction(input: { prediction: string }): PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot>;
  run(): Promise<PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot>>;
  investigate(input: {
    learnerText: string;
    reflection?: Parameters<PrimmExercise['recordInvestigation']>[0]['reflection'];
  }): Promise<PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot>>;
  modify(input: {
    patch: Record<string, unknown>;
    modification: string;
  }): PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot>;
  make(input: {
    variation: string;
    patch?: Record<string, unknown> | undefined;
  }): Promise<PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot>>;
  observe(): PlaygroundPrimmOutcome<PlaygroundObservation>;
  runStarterCell(input: { cellId: string; explicit?: boolean }): PlaygroundPrimmOutcome<PlaygroundCellState>;
  editStarterCell(input: { cellId: string; source: string }): PlaygroundPrimmOutcome<PlaygroundCellState>;
  assess(): PrimmAssessment;
  snapshot(): PlaygroundPrimmSnapshot;
}

export type PlaygroundPrimmBuildOutcome =
  | { status: 'ready'; composition: PlaygroundPrimm }
  | { status: 'refused'; reason: PlaygroundPrimmRefusalReason; detail: string };

function refused<T>(reason: PlaygroundPrimmRefusalReason, detail: string): PlaygroundPrimmOutcome<T> {
  return { status: 'refused', reason, detail };
}

function buildRefused(detail: string): PlaygroundPrimmBuildOutcome {
  return { status: 'refused', reason: 'invalid-composition', detail };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isRecordValue(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validate starter cells fail-closed: unique non-empty ids, non-empty
 * sources. Cells are data only — a cell whose source is an executable
 * script is a task 4.1 load-admission concern, not re-decided here.
 */
function validateCells(
  cells: readonly PlaygroundStarterCell[],
): { status: 'ok'; value: Map<string, PlaygroundCellState> } | { status: 'refused'; detail: string } {
  const byId = new Map<string, PlaygroundCellState>();
  for (let i = 0; i < cells.length; i += 1) {
    const cell: unknown = cells[i];
    if (!isRecordValue(cell)) return { status: 'refused', detail: `starterCells[${i}] must be an object` };
    if (!isNonEmptyString(cell['id'])) return { status: 'refused', detail: `starterCells[${i}].id must be a non-empty string` };
    if (byId.has(cell['id'] as string)) return { status: 'refused', detail: `duplicate starter cell id "${String(cell['id'])}"` };
    if (!isNonEmptyString(cell['source'])) {
      return { status: 'refused', detail: `starterCells[${i}] ("${String(cell['id'])}").source must be a non-empty editable cell source` };
    }
    byId.set(cell['id'] as string, {
      id: cell['id'] as string,
      source: cell['source'] as string,
      executed: false,
      output: null,
    });
  }
  return { status: 'ok', value: byId };
}

/** The session port shape the composition drives (checked structurally). */
function isPlaygroundSession(value: unknown): value is PlaygroundSession {
  if (!isRecordValue(value)) return false;
  return ['step', 'predict', 'modify', 'reset', 'observe', 'act', 'snapshot'].every(
    (key) => typeof value[key] === 'function',
  );
}

/**
 * Compose one playground comprehension exercise: the 2.1 playground session
 * plus its starter cells, with the settled PRIMM exercise (from `primm.ts`,
 * built from `pack`/`spec`/`deps` unchanged) driving the step order.
 * Fail-closed on an invalid session or cells; pack-composition refusals
 * delegate to `createPrimmExercise` (reason `invalid-composition`).
 */
export function createPlaygroundPrimm(
  input: { session: PlaygroundSession; starterCells: readonly PlaygroundStarterCell[] },
  pack: PrimitivePack,
  spec: PrimmExerciseSpec,
  deps: PrimmExerciseDeps,
): PlaygroundPrimmBuildOutcome {
  if (!isPlaygroundSession(input?.session)) {
    return buildRefused('createPlaygroundPrimm needs a playground session (step/predict/modify/reset/observe/snapshot)');
  }
  if (!Array.isArray(input?.starterCells)) {
    return buildRefused('createPlaygroundPrimm needs starterCells as a list (possibly empty)');
  }
  const cellsChecked = validateCells(input.starterCells);
  if (cellsChecked.status === 'refused') return buildRefused(cellsChecked.detail);
  // The expected output rides beside the public cell state; it is revealed
  // only by an explicit post-prediction run (D3), never through snapshot.
  const expectedById = new Map<string, string | undefined>(
    input.starterCells.map((c) => [c.id, c.expectedOutput]),
  );

  const built = createPrimmExercise(pack, spec, deps);
  if (built.status === 'refused') return { status: 'refused', reason: built.reason, detail: built.detail };
  const exercise: PrimmExercise = built.exercise;
  const session: PlaygroundSession = input.session;
  const cells = cellsChecked.value;

  const snapshot = (): PlaygroundPrimmSnapshot => ({
    playground: session.snapshot(),
    primm: exercise.snapshot(),
    cells: [...cells.values()].map((c) => ({ ...c })),
  });

  const ok = (): PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot> => ({ status: 'ok', value: snapshot() });

  const hasPrediction = (): boolean => exercise.snapshot().prediction !== null;

  const missingPredictionRefusal = <T,>(what: string): PlaygroundPrimmOutcome<T> =>
    refused(
      'missing-prediction',
      `${what} cannot reveal an outcome before a prediction is recorded (missing step: predict): record your prediction first; no outcome was revealed and nothing advanced`,
    );

  function recordPrediction(input: { prediction: string }): PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot> {
    // PRIMM order first: a second prediction refuses in the PRIMM seam and
    // the playground session is never touched (evidence stays singular).
    const outcome = exercise.recordPrediction(input);
    if (outcome.status === 'refused') return refused(outcome.reason, outcome.detail);
    // Mirror into the playground evidence trail (same verbatim text). The
    // session's own predict refuses empty text, already refused above.
    const mirrored: PlaygroundActionOutcome<PlaygroundEvidenceRecord> = session.predict({ prediction: input.prediction });
    if (mirrored.status === 'refused') {
      return refused('invalid-input', `the playground session refused the mirrored prediction (${mirrored.reason}: ${mirrored.detail})`);
    }
    return ok();
  }

  async function run(): Promise<PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot>> {
    if (!hasPrediction()) return missingPredictionRefusal('the playground run');
    // Run the authored transition so the outcome is revealed in the
    // playground state only after the prediction exists (AC-22).
    const stepped = session.step();
    if (stepped.status === 'refused') {
      return refused('invalid-input', `the playground step refused after the prediction (${stepped.reason}: ${stepped.detail}); the recorded prediction stands`);
    }
    // The host-reviewed fixture is the authority for the run evidence.
    const outcome = await exercise.runFixture();
    if (outcome.status === 'refused') return refused(outcome.reason, outcome.detail);
    return ok();
  }

  async function investigate(input: {
    learnerText: string;
    reflection?: Parameters<PrimmExercise['recordInvestigation']>[0]['reflection'];
  }): Promise<PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot>> {
    const outcome = await exercise.recordInvestigation(input);
    if (outcome.status === 'refused') return refused(outcome.reason, outcome.detail);
    return ok();
  }

  function modify(input: {
    patch: Record<string, unknown>;
    modification: string;
  }): PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot> {
    // PRIMM order first (investigate must precede modify, D3): a refusal
    // here names the missing step and leaves the playground untouched.
    const outcome = exercise.recordModification({ modification: input?.modification as string });
    if (outcome.status === 'refused') return refused(outcome.reason, outcome.detail);
    // Land the modification in the disposable playground state only.
    if (!isRecordValue(input?.patch) || Object.keys(input.patch).length === 0) {
      return refused('invalid-input', 'modify needs a non-empty patch of playground fields to change');
    }
    const applied = session.modify({ patch: input.patch });
    if (applied.status === 'refused') return refused('invalid-input', applied.detail);
    return ok();
  }

  async function make(input: {
    variation: string;
    patch?: Record<string, unknown> | undefined;
  }): Promise<PlaygroundPrimmOutcome<PlaygroundPrimmSnapshot>> {
    const outcome = await exercise.recordMake({ variation: input?.variation as string });
    if (outcome.status === 'refused') return refused(outcome.reason, outcome.detail);
    // Land any variation patch in the disposable state after the
    // validator seam recorded the attempt (pass or fail evidence stands).
    if (input?.patch !== undefined) {
      if (!isRecordValue(input.patch) || Object.keys(input.patch).length === 0) {
        return refused('invalid-input', 'make patch, when given, must be a non-empty patch of playground fields');
      }
      const applied = session.modify({ patch: input.patch });
      if (applied.status === 'refused') return refused('invalid-input', applied.detail);
    }
    return ok();
  }

  function observe(): PlaygroundPrimmOutcome<PlaygroundObservation> {
    // Viewing advances nothing: delegates to the session observe, which
    // satisfies no PRIMM step (prediction stays null until recorded).
    const seen = session.observe();
    if (seen.status === 'refused') return refused(seen.reason, seen.detail);
    return { status: 'ok', value: seen.value };
  }

  function runStarterCell(input: { cellId: string; explicit?: boolean }): PlaygroundPrimmOutcome<PlaygroundCellState> {
    const cell = typeof input?.cellId === 'string' ? cells.get(input.cellId) : undefined;
    if (cell === undefined) {
      return refused('unknown-cell', `no starter cell "${String(input?.cellId)}" in this playground; refusing fail-closed, nothing ran`);
    }
    if (input.explicit !== true) {
      return refused(
        'cell-not-explicit',
        `starter cell "${cell.id}" runs only on an explicit learner action inside the frame, never automatically; nothing ran`,
      );
    }
    if (!hasPrediction()) return missingPredictionRefusal(`starter cell "${cell.id}"`);
    cell.executed = true;
    cell.output = expectedById.get(cell.id) ?? null;
    return { status: 'ok', value: { ...cell } };
  }

  function editStarterCell(input: { cellId: string; source: string }): PlaygroundPrimmOutcome<PlaygroundCellState> {
    const cell = typeof input?.cellId === 'string' ? cells.get(input.cellId) : undefined;
    if (cell === undefined) {
      return refused('unknown-cell', `no starter cell "${String(input?.cellId)}" in this playground; refusing fail-closed, nothing changed`);
    }
    if (!isNonEmptyString(input?.source)) {
      return refused('invalid-input', `editing starter cell "${cell.id}" needs a non-empty source`);
    }
    cell.source = input.source;
    // An edited cell is unexecuted starter data again: no result stands.
    cell.executed = false;
    cell.output = null;
    return { status: 'ok', value: { ...cell } };
  }

  const composition: PlaygroundPrimm = {
    recordPrediction,
    run,
    investigate,
    modify,
    make,
    observe,
    runStarterCell,
    editStarterCell,
    assess: () => exercise.assess(),
    snapshot,
  };
  return { status: 'ready', composition };
}

// Re-exported step type for callers composing assessments (no duplicate list).
export type { PrimmStep };
