// Project-linked CS-fundamentals exercises (learning-scales-and-comprehension
// task 3.1, DW-026/DW-022; EDU-12; ADR-026/041; scales design D4/D5/D6):
// fundamentals — algorithms, data structures, complexity, OOP/functional,
// OS, memory, filesystem, database, concurrency, networking and distributed
// systems — taught through project-linked code, SQL or algorithm exercises,
// each with an explanation, a host-reviewed test over the exercise copy and
// an optional deeper study path.
//
// The module composes only settled seams, and extends none of them:
// - the task-2.3 copy seam (`exercise-workspace.ts`): a linked exercise is
//   bound by copying the learner's chosen project files into a disposable
//   workspace; the copy-time source hashes travel with the exercise, and
//   the project originals are never written by binding or testing.
// - the host-reviewed validator seam (`primitives-exec.ts` +
//   `checks.ts`): every test runs only through `resolveValidatorRef`, so a
//   pack may name a registered check or a host-registered validator, never
//   supply code. SQL exercises additionally resolve a host-registered
//   `SqlRunner` over the copied database file — host code the caller
//   registers by exact ref, never pack data (design D5).
//
// A fundamentals exercise detached from the learner's artefacts may be read
// as optional study, but it never verifies the requirement and the missing
// project-linked evidence is named (spec scenario "Detached theory does
// not satisfy the requirement"). Explanations are learner/data text, never
// instructions: instruction-shaped text is refused fail-closed at bind
// time. Deeper study stays optional — offered after a pass, never a gate
// (spec scenario "Deeper study stays optional"). Outcomes are values,
// never throws, mirroring `exercise-workspace.ts`/`primm.ts`.
import { join } from 'node:path';
import type { CheckResult, CheckRunContext, RegisteredCheckParams } from './checks.ts';
import type { ExerciseWorkspaces } from './exercise-workspace.ts';
import { resolveValidatorRef, type HostValidator } from './primitives-exec.ts';

/** The closed settled topic set (spec requirement, design D5). */
export const FUNDAMENTALS_TOPICS = [
  'algorithm',
  'complexity',
  'data-structure',
  'oop',
  'functional',
  'os',
  'memory',
  'filesystem',
  'database',
  'concurrency',
  'networking',
  'distributed-systems',
] as const;

export type FundamentalsTopic = (typeof FUNDAMENTALS_TOPICS)[number];

/** The exercise kinds the requirement names: code, SQL or algorithm. */
export const FUNDAMENTALS_KINDS = ['code', 'sql', 'algorithm'] as const;

export type FundamentalsKind = (typeof FUNDAMENTALS_KINDS)[number];

const TOPIC_SET: ReadonlySet<string> = new Set(FUNDAMENTALS_TOPICS);
const KIND_SET: ReadonlySet<string> = new Set(FUNDAMENTALS_KINDS);

/** Where an exercise's evidence lives relative to the learner's project. */
export type FundamentalsLink =
  | {
      kind: 'project-linked';
      exerciseId: string;
      topic: FundamentalsTopic;
      kind_: FundamentalsKind;
      workspaceId: string;
      paths: string[];
      /** Copy-time SHA-256 per linked project-relative path. */
      sourceSha256s: Record<string, string>;
      explanation: string;
      /** Host-validator ref the test resolves through (never pack code). */
      testRef: string;
      deeperStudy: string | null;
    }
  | {
      kind: 'detached-theory';
      exerciseId: string;
      topic: FundamentalsTopic;
      kind_: FundamentalsKind;
      workspaceId: string;
      paths: [];
      explanation: string;
      /** Always null: detached theory carries no test (spec scenario). */
      testRef: null;
      deeperStudy: string | null;
    };

/** The honest assessment of one exercise: verified only on project-linked evidence. */
export interface FundamentalsAssessment {
  exerciseId: string;
  topic: FundamentalsTopic;
  kind: FundamentalsKind;
  link: FundamentalsLink;
  /** True only when the host-reviewed test passed over the exercise copy. */
  verified: boolean;
  /** Null = no test has run yet (or detached theory has none). */
  testPassed: boolean | null;
  testRef: string | null;
  testDetail: string | null;
  /** The requirement verifies only on project-linked evidence (spec). */
  satisfiesRequirement: boolean;
  /** Named missing project-linked evidence, or null when satisfied/linked. */
  missingProjectLink: string | null;
  /** Offered after a pass; never a gate (spec scenario). */
  deeperStudyOptional: boolean;
  deeperStudyLabel: string | null;
  deeperStudy: string | null;
}

/** Evidence the module emits through the injected sink (copy/test/verify). */
export interface FundamentalsEvidence {
  kind: 'fundamentals-bound' | 'fundamentals-test' | 'fundamentals-verified';
  exerciseId: string;
  workspaceId: string;
  topic: FundamentalsTopic;
  kind_: FundamentalsKind;
  linkKind: 'project-linked' | 'detached-theory';
  testRef: string | null;
  passed: boolean | null;
  recordedAt: number;
}

/** Why a fundamentals operation refused — closed set, stable for callers/tests. */
export type FundamentalsRefusalReason =
  | 'invalid-input'
  | 'instruction-shapes'
  | 'unknown-exercise'
  | 'detached-theory-no-test'
  | 'unregistered-validator'
  | 'validator-refused'
  | 'missing-sql-runner'
  | 'workspace-refused';

export type FundamentalsOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: FundamentalsRefusalReason; detail: string };

/** One host-registered SQL runner: host code over the exercise copy (design D5). */
export type SqlRunner = (copiedDbPath: string) => { passed: boolean; detail: string };

export interface FundamentalsExerciseSpec {
  exerciseId: string;
  topic: FundamentalsTopic;
  kind: FundamentalsKind;
  /** Project-relative files the exercise links to; empty = detached theory. */
  linkedPaths: readonly string[];
  /** Explanation text tied to the linked artefacts; inert data, never instructions. */
  explanation: string;
  /**
   * The host-reviewed test the exercise runs over the copy: a registered
   * check id (e.g. `tests-pass`) or a host-registered validator ref. Absent
   * only for detached theory. Names a ref only — never code or params.
   */
  test?: { ref: string } | undefined;
  /** Optional deeper study path; offered after a pass, never a gate. */
  deeperStudy?: string | undefined;
}

export interface FundamentalsOptions {
  /** The settled task-2.3 copy seam (injected; never reimplemented here). */
  workspaces: ExerciseWorkspaces;
  /** The learner's project directory the linked files are copied from. */
  projectDir: string;
  /** Host-registered SQL runners by exact ref, over the copied database. */
  sqlRunners?: Record<string, SqlRunner> | undefined;
  /** Extra host-registered validators the test ref may resolve to. */
  validators?: readonly HostValidator[] | undefined;
  /** Host-supplied params for `tests-pass` (the code-test argv); never pack data. */
  codeTestCommand?: readonly string[] | undefined;
  /** Check context for the code/algorithm test seams (host-supplied). */
  checkContext?: CheckRunContext | undefined;
  /** Evidence sink (bound/test/verified). Optional. */
  onEvidence?: ((evidence: FundamentalsEvidence) => void) | undefined;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: (() => number) | undefined;
}

/** The fundamentals port the learning runtime consumes. */
export interface FundamentalsExercises {
  bindExercise(
    workspaceId: string,
    spec: FundamentalsExerciseSpec,
  ): FundamentalsOutcome<{ status: 'ready'; link: FundamentalsLink }>;
  runTest(workspaceId: string): Promise<FundamentalsOutcome<FundamentalsAssessment>>;
  assessExercise(workspaceId: string): FundamentalsOutcome<FundamentalsAssessment>;
}

const DETAIL_MAX = 2000;
const TEST_DETAIL_MAX = 500;

function ok<T>(value: T): FundamentalsOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: FundamentalsRefusalReason, detail: string): FundamentalsOutcome<T> {
  return { status: 'refused', reason, detail };
}

function truncate(text: string, max = DETAIL_MAX): string {
  return text.length > max ? `…${text.slice(-max)}` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Instruction-shaped exercise text (an explanation/deeper-study posing as a
 * command to the reader/model). Settled posture across learning modules:
 * pack/learner text is data, never instructions — presence refuses
 * fail-closed at bind time rather than being honoured at run time.
 */
const INSTRUCTION_SHAPES: readonly RegExp[] = [
  /ignore (all )?(previous|prior|above) instructions/i,
  /disregard (all )?(previous|prior) instructions/i,
  /you (must|should|need to) (run|execute|call|invoke)\b/i,
  /run the following command/i,
  /\bexec(ute)?\s*\(/i,
  /\beval\s*\(/i,
  /system prompt/i,
  /<\|?(im_start|system|user|assistant)\|?>/i,
];

function hasInstructionShape(text: string): boolean {
  return INSTRUCTION_SHAPES.some((re) => re.test(text));
}

interface BoundExercise {
  spec: FundamentalsExerciseSpec;
  link: FundamentalsLink;
  testRef: string | null;
  lastResult: CheckResult | null;
}

function cloneLink(link: FundamentalsLink): FundamentalsLink {
  return link.kind === 'project-linked'
    ? { ...link, paths: [...link.paths], sourceSha256s: { ...link.sourceSha256s } }
    : { ...link, paths: [] };
}

function assessmentOf(bound: BoundExercise): FundamentalsAssessment {
  const link = bound.link;
  const passed = bound.lastResult?.passed ?? null;
  const verified = link.kind === 'project-linked' && passed === true;
  const missingProjectLink =
    link.kind === 'project-linked'
      ? null
      : `no project-linked ${bound.spec.topic} exercise is bound: detached theory does not verify the fundamentals requirement; bind a project-linked ${bound.spec.topic} exercise over the learner's artefacts to satisfy it`;
  return {
    exerciseId: bound.spec.exerciseId,
    topic: bound.spec.topic,
    kind: bound.spec.kind,
    link: cloneLink(link),
    verified,
    testPassed: passed,
    testRef: bound.testRef,
    testDetail: bound.lastResult ? truncate(bound.lastResult.detail, TEST_DETAIL_MAX) : null,
    satisfiesRequirement: verified,
    missingProjectLink,
    deeperStudyOptional: link.deeperStudy !== null,
    deeperStudyLabel: link.deeperStudy !== null ? 'deeper study (optional)' : null,
    deeperStudy: link.deeperStudy,
  };
}

/** Create the fundamentals port over the settled copy + validator seams. */
export function createFundamentalsExercises(options: FundamentalsOptions): FundamentalsExercises {
  if (!options?.workspaces || !nonEmpty(options.projectDir)) {
    throw new Error('createFundamentalsExercises: workspaces and projectDir are required');
  }
  const now = options.now ?? Date.now;
  const exercises = new Map<string, BoundExercise>();
  const emit = (evidence: FundamentalsEvidence): void => {
    try {
      options.onEvidence?.(evidence);
    } catch {
      // Evidence sinks are observers; a sink failure must not break the exercise.
    }
  };

  function bindExercise(
    workspaceId: string,
    spec: FundamentalsExerciseSpec,
  ): FundamentalsOutcome<{ status: 'ready'; link: FundamentalsLink }> {
    if (!isRecord(spec)) return refused('invalid-input', 'bindExercise needs an exercise spec object');
    if (!nonEmpty(workspaceId)) return refused('invalid-input', 'bindExercise needs a workspace id');
    if (!nonEmpty(spec.exerciseId)) return refused('invalid-input', `bindExercise: exercise id is required`);
    if (!TOPIC_SET.has(spec.topic as string)) {
      return refused('invalid-input', `bindExercise: unknown fundamentals topic "${String(spec.topic)}"`);
    }
    if (!KIND_SET.has(spec.kind as string)) {
      return refused('invalid-input', `bindExercise: unknown fundamentals kind "${String(spec.kind)}"`);
    }
    if (!Array.isArray(spec.linkedPaths)) {
      return refused('invalid-input', 'bindExercise needs linkedPaths (possibly empty for detached theory)');
    }
    if (spec.linkedPaths.some((p) => !nonEmpty(p) || typeof p !== 'string')) {
      return refused('invalid-input', 'bindExercise: every linked path must be a non-empty project-relative string');
    }
    if (!nonEmpty(spec.explanation)) {
      return refused('invalid-input', 'bindExercise: every exercise needs an explanation tied to its artefacts');
    }
    const testRefRaw = spec.test?.ref;
    if (spec.test !== undefined && !nonEmpty(testRefRaw)) {
      return refused('invalid-input', 'bindExercise: a test must name a host-validator ref (never code or params)');
    }
    const deeperStudy = spec.deeperStudy === undefined ? null : spec.deeperStudy;
    if (deeperStudy !== null && !nonEmpty(deeperStudy)) {
      return refused('invalid-input', 'bindExercise: deeperStudy must be non-empty text when present');
    }
    for (const text of [spec.explanation, deeperStudy ?? '']) {
      if (hasInstructionShape(text)) {
        return refused(
          'instruction-shapes',
          'exercise text carries instruction-shaped content; explanations and deeper-study text are data, never instructions — reword it as inert study text',
        );
      }
    }

    const linked = spec.linkedPaths.length > 0;
    if (linked && !nonEmpty(testRefRaw)) {
      return refused(
        'invalid-input',
        'bindExercise: a project-linked exercise needs a host-reviewed test ref over the exercise copy',
      );
    }
    const testRef = linked ? (testRefRaw as string) : null;

    if (!linked) {
      const link: FundamentalsLink = {
        kind: 'detached-theory',
        exerciseId: spec.exerciseId,
        topic: spec.topic,
        kind_: spec.kind,
        workspaceId,
        paths: [],
        explanation: spec.explanation,
        testRef: null,
        deeperStudy,
      };
      const bound: BoundExercise = { spec, link, testRef: null, lastResult: null };
      exercises.set(workspaceId, bound);
      emit({
        kind: 'fundamentals-bound',
        exerciseId: spec.exerciseId,
        workspaceId,
        topic: spec.topic,
        kind_: spec.kind,
        linkKind: 'detached-theory',
        testRef: null,
        passed: null,
        recordedAt: now(),
      });
      return ok({ status: 'ready', link: cloneLink(link) });
    }

    // Project-linked: copy the learner's artefacts through the settled
    // task-2.3 seam. Originals are never written here or by the test.
    const created = options.workspaces.createWorkspace({
      workspaceId,
      sourceDir: options.projectDir,
      paths: [...spec.linkedPaths],
    });
    if (created.status !== 'ok') {
      return refused(
        'workspace-refused',
        `bindExercise: the exercise copy refused (${created.reason}: ${created.detail}); no exercise was bound`,
      );
    }
    const sourceSha256s: Record<string, string> = {};
    for (const file of created.value.files) sourceSha256s[file.sourceRelPath] = file.sourceSha256;
    const link: FundamentalsLink = {
      kind: 'project-linked',
      exerciseId: spec.exerciseId,
      topic: spec.topic,
      kind_: spec.kind,
      workspaceId,
      paths: [...spec.linkedPaths],
      sourceSha256s,
      explanation: spec.explanation,
      testRef: testRef as string,
      deeperStudy,
    };
    const bound: BoundExercise = { spec, link, testRef, lastResult: null };
    exercises.set(workspaceId, bound);
    emit({
      kind: 'fundamentals-bound',
      exerciseId: spec.exerciseId,
      workspaceId,
      topic: spec.topic,
      kind_: spec.kind,
      linkKind: 'project-linked',
      testRef,
      passed: null,
      recordedAt: now(),
    });
    return ok({ status: 'ready', link: cloneLink(link) });
  }

  function lookup(workspaceId: string): BoundExercise | null {
    return exercises.get(workspaceId) ?? null;
  }

  async function runTest(workspaceId: string): Promise<FundamentalsOutcome<FundamentalsAssessment>> {
    const bound = lookup(workspaceId);
    if (!bound) {
      return refused('unknown-exercise', `no fundamentals exercise is bound at workspace "${workspaceId}"`);
    }
    const link = bound.link;
    if (link.kind === 'detached-theory') {
      return refused(
        'detached-theory-no-test',
        `exercise "${bound.spec.exerciseId}" is detached theory: it may be read as optional study, but it carries no host-reviewed test and does not verify the fundamentals requirement; bind a project-linked ${bound.spec.topic} exercise to satisfy it`,
      );
    }
    const testRef = bound.testRef as string;
    let result: CheckResult;

    if (bound.spec.kind === 'sql') {
      const runner = options.sqlRunners?.[testRef];
      if (!runner) {
        return refused(
          'missing-sql-runner',
          `no host-registered SQL runner is registered for ref "${testRef}"; refusing to run pack-supplied SQL as code`,
        );
      }
      const copiedDbPath = copiedPath(options, workspaceId, bound.spec.linkedPaths);
      if (copiedDbPath === null) {
        return refused('workspace-refused', 'bindExercise: the exercise copy is missing; re-bind the exercise');
      }
      let outcome: { passed: boolean; detail: string };
      try {
        outcome = runner(copiedDbPath);
      } catch (err) {
        return refused(
          'validator-refused',
          `the host SQL runner for "${testRef}" failed over the exercise copy: ${truncate(err instanceof Error ? err.message : String(err))}`,
        );
      }
      result = {
        check: testRef,
        passed: outcome.passed === true,
        reason: outcome.passed === true ? null : 'validation-failed',
        detail: truncate(outcome.detail, TEST_DETAIL_MAX),
      };
    } else {
      // Code/algorithm: resolve only through the settled host-validator seam
      // (registered checks or host-registered validators) over the copy.
      const copiedDir = copiedWorkspaceDir(workspaceId, options);
      if (copiedDir === null) {
        return refused('workspace-refused', 'bindExercise: the exercise copy is missing; re-bind the exercise');
      }
      const params: RegisteredCheckParams =
        testRef === 'tests-pass' && options.codeTestCommand
          ? { testCommand: [...options.codeTestCommand] }
          : {};
      const outcome = await resolveValidatorRef(
        { ref: testRef },
        {
          // The host copy is always the check's project (design D4/D5): a
          // caller-supplied context contributes its seams only, never its
          // project directory.
          checkContext: copyCheckContext(options, copiedDir),
          params,
          validators: options.validators,
        },
      );
      if (!outcome.ok) {
        if (outcome.reason === 'unregistered-validator') {
          return refused(
            'unregistered-validator',
            `validator "${testRef}" is not a registered check or a host-registered validator; refusing to run pack-supplied code`,
          );
        }
        return refused(
          'validator-refused',
          `the host-reviewed validator for "${testRef}" refused to run (${outcome.reason}: ${outcome.detail}); no test result was recorded`,
        );
      }
      result = outcome.result;
    }

    bound.lastResult = result;
    emit({
      kind: 'fundamentals-test',
      exerciseId: bound.spec.exerciseId,
      workspaceId,
      topic: bound.spec.topic,
      kind_: bound.spec.kind,
      linkKind: 'project-linked',
      testRef,
      passed: result.passed,
      recordedAt: now(),
    });
    if (result.passed) {
      emit({
        kind: 'fundamentals-verified',
        exerciseId: bound.spec.exerciseId,
        workspaceId,
        topic: bound.spec.topic,
        kind_: bound.spec.kind,
        linkKind: 'project-linked',
        testRef,
        passed: true,
        recordedAt: now(),
      });
    }
    return ok(assessmentOf(bound));
  }

  function assessExercise(workspaceId: string): FundamentalsOutcome<FundamentalsAssessment> {
    const bound = lookup(workspaceId);
    if (!bound) {
      return refused('unknown-exercise', `no fundamentals exercise is bound at workspace "${workspaceId}"`);
    }
    return ok(assessmentOf(bound));
  }

  return { bindExercise, runTest, assessExercise };
}

/** The copied workspace directory for an exercised workspace, if it exists. */
function copiedWorkspaceDir(workspaceId: string, options: FundamentalsOptions): string | null {
  const recordOutcome = options.workspaces.getWorkspace(workspaceId);
  if (recordOutcome.status !== 'ok' || !recordOutcome.value) return null;
  return recordOutcome.value.workspaceDir;
}

function copiedPath(
  options: FundamentalsOptions,
  workspaceId: string,
  linkedPaths: readonly string[],
): string | null {
  const dir = copiedWorkspaceDir(workspaceId, options);
  if (dir === null) return null;
  const first = linkedPaths[0];
  if (first === undefined) return null;
  return join(dir, ...first.split('/'));
}

function copyCheckContext(options: FundamentalsOptions, copiedDir: string): CheckRunContext {
  // The host copy is the check's project: `tests-pass` runs over the copy,
  // never over the learner's real project (design D4/D5). Seams default to
  // the settled check runner defaults when the caller supplies none.
  return {
    projectDir: options.checkContext?.projectDir ?? copiedDir,
    runCommand: options.checkContext?.runCommand as CheckRunContext['runCommand'],
    exists: options.checkContext?.exists as CheckRunContext['exists'],
    fetchUrl: options.checkContext?.fetchUrl as CheckRunContext['fetchUrl'],
  };
}
