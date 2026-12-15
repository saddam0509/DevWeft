// Mission progress in the existing Store (DW-026; ADR-017; learning-paths
// design D2, task 1.3). Enrolment pins the pack version; chapter states are
// `not-started | in-progress | needs-revision | blocked | verified |
// completed`. A chapter becomes `verified` only when its registered checks
// (task 1.2) pass on the learner's project, and `completed` only when the
// learner closes it after verification. Reopening a chapter flags later
// chapters that fed on its evidence `needs-revision` (transitively) and
// leaves everything else untouched; no task is ever created or re-run.
// Progress is learner-local data only: reset deletes the enrolment rows and
// never touches project files. Outcomes are values, never throws, so API
// routes (task 1.4) can map them directly.
import type { Store, StoredMissionChapter, StoredMissionEnrolment } from '../store/index.ts';
import { runRegisteredChecks, type CheckResult, type CheckRunContext, type RegisteredCheckParams } from './checks.ts';
import type { Mission, MissionChapter, MissionCompletionPath } from './missions.ts';

/** Chapter states (design D2) — the closed set, in lifecycle order. */
export const CHAPTER_STATES = [
  'not-started',
  'in-progress',
  'needs-revision',
  'blocked',
  'verified',
  'completed',
] as const;

export type ChapterState = (typeof CHAPTER_STATES)[number];

/** Why a progress operation refused — closed set, stable for tests/callers. */
export type ProgressRefusalReason =
  | 'invalid-input'
  | 'no-enrolment'
  | 'version-conflict'
  | 'unknown-chapter'
  | 'invalid-transition';

/** Outcome of a progress operation: a value, or a refusal with its reason. */
export type ProgressOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: ProgressRefusalReason; detail: string };

/** One chapter's progress inside a snapshot, in pack order. */
export interface ChapterProgress {
  chapterId: string;
  state: ChapterState;
  /** Evidence refs recorded when the chapter verified (pack evidence ids). */
  evidence: string[];
  /** Latest fail-closed detail (check failure output / revision source). */
  detail: string | null;
}

/** A full enrolment snapshot: pin, completion path, decisions, chapters. */
export interface MissionProgressSnapshot {
  enrolment: {
    projectId: string;
    missionId: string;
    /** Pinned pack version at enrolment; never silently moves. */
    missionVersion: string;
    completionPath: string;
    decisions: Record<string, string>;
  };
  chapters: ChapterProgress[];
  /** First chapter (pack order) not yet verified/completed, or `null`. */
  nextChapterId: string | null;
}

/** Outcome of verifying one chapter against its registered checks. */
export interface VerifyChapterOutcome {
  chapter: ChapterProgress;
  /** True only when every check passed (and the chapter is now verified). */
  passed: boolean;
  results: CheckResult[];
}

/** Outcome of reopening one chapter (with needs-revision propagation). */
export interface ReopenChapterOutcome {
  chapter: ChapterProgress;
  /** Chapters flipped to `needs-revision`, in pack order. */
  needsRevision: string[];
}

/** The progress port the controller/API consume (task 1.4). Pure of I/O
 *  besides the injected store and the check seams of task 1.2. */
export interface MissionProgress {
  /**
   * Enrol a project in a mission, pinning its version and seeding every
   * chapter `not-started`. Re-enrolling the same version is idempotent;
   * a different version against an existing pin refuses `version-conflict`.
   */
  enrol(
    projectId: string,
    mission: Mission,
    options?: { completionPath?: string },
  ): ProgressOutcome<MissionProgressSnapshot>;
  /** The enrolment snapshot, or `null` when never enrolled. */
  getProgress(projectId: string, missionId: string): MissionProgressSnapshot | null;
  /** Record/merge one learner decision; refused without an enrolment. */
  recordDecision(
    projectId: string,
    missionId: string,
    key: string,
    value: string,
  ): ProgressOutcome<Record<string, string>>;
  /** not-started/blocked/needs-revision -> in-progress. */
  startChapter(projectId: string, missionId: string, chapterId: string): ProgressOutcome<ChapterProgress>;
  /** in-progress -> blocked. */
  blockChapter(projectId: string, missionId: string, chapterId: string): ProgressOutcome<ChapterProgress>;
  /**
   * Run the chapter's registered checks on the project (task 1.2 engines).
   * All passing verifies the chapter and records its pack evidence refs;
   * any failure keeps it `in-progress` with the failure detail stored.
   */
  verifyChapter(
    projectId: string,
    mission: Mission,
    chapterId: string,
    params: RegisteredCheckParams,
    ctx: CheckRunContext,
  ): Promise<ProgressOutcome<VerifyChapterOutcome>>;
  /** verified -> completed (the learner closes after verification). */
  completeChapter(projectId: string, missionId: string, chapterId: string): ProgressOutcome<ChapterProgress>;
  /**
   * Reopen a verified/completed chapter back to `in-progress` and flag
   * every later chapter fed by its evidence `needs-revision` (transitively
   * through shared evidence refs). Unrelated chapters stay untouched.
   */
  reopenChapter(
    projectId: string,
    mission: Mission,
    chapterId: string,
  ): ProgressOutcome<ReopenChapterOutcome>;
  /** Delete the enrolment + chapters; `true` when a row existed. */
  resetMission(projectId: string, missionId: string): ProgressOutcome<boolean>;
}

const DETAIL_MAX = 2000;

/** The pack completion routes (design D1); `local` is always available. */
const MISSION_COMPLETION_PATH_SET: readonly MissionCompletionPath[] = ['local', 'hosted-optional'];

function ok<T>(value: T): ProgressOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: ProgressRefusalReason, detail: string): ProgressOutcome<T> {
  return { status: 'refused', reason, detail };
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function toChapterProgress(row: StoredMissionChapter): ChapterProgress {
  return { chapterId: row.chapterId, state: row.state, evidence: [...row.evidence], detail: row.detail };
}

function snapshotOf(enrolment: StoredMissionEnrolment, chapters: readonly StoredMissionChapter[]): MissionProgressSnapshot {
  const ordered = [...chapters].sort((a, b) => a.position - b.position || (a.chapterId < b.chapterId ? -1 : 1));
  const next = ordered.find((c) => c.state !== 'verified' && c.state !== 'completed');
  return {
    enrolment: {
      projectId: enrolment.projectId,
      missionId: enrolment.missionId,
      missionVersion: enrolment.missionVersion,
      completionPath: enrolment.completionPath,
      decisions: { ...enrolment.decisions },
    },
    chapters: ordered.map(toChapterProgress),
    nextChapterId: next ? next.chapterId : null,
  };
}

/**
 * Later chapters fed by `fromChapterId`'s evidence, transitively: a chapter
 * is affected when it shares an evidence ref with the reopened chapter or
 * with any already-affected chapter. Pack order is preserved.
 */
function affectedChapterIds(mission: Mission, fromChapterId: string): string[] {
  const index = new Map(mission.chapters.map((c, i) => [c.id, i] as const));
  const fromIndex = index.get(fromChapterId);
  if (fromIndex === undefined) return [];
  const byId = new Map(mission.chapters.map((c) => [c.id, c] as const));
  const affected = new Set<string>();
  const fedEvidence = new Set<string>(byId.get(fromChapterId)?.evidence ?? []);
  // Fixpoint: newly affected chapters contribute their own evidence refs.
  let grew = true;
  while (grew) {
    grew = false;
    for (const chapter of mission.chapters) {
      if ((index.get(chapter.id) as number) <= fromIndex) continue;
      if (affected.has(chapter.id)) continue;
      if (chapter.evidence.some((ref) => fedEvidence.has(ref))) {
        affected.add(chapter.id);
        for (const ref of chapter.evidence) fedEvidence.add(ref);
        grew = true;
      }
    }
  }
  return mission.chapters.filter((c) => affected.has(c.id)).map((c) => c.id);
}

/** Create the progress port over one durable store (ADR-017). */
export function createMissionProgress(store: Store): MissionProgress {
  function loadSnapshot(projectId: string, missionId: string): MissionProgressSnapshot | null {
    const enrolment = store.getMissionEnrolment(projectId, missionId);
    if (!enrolment) return null;
    return snapshotOf(enrolment, store.listMissionChapters(projectId, missionId));
  }

  function enrol(
    projectId: string,
    mission: Mission,
    options: { completionPath?: string } = {},
  ): ProgressOutcome<MissionProgressSnapshot> {
    if (typeof projectId !== 'string' || projectId.trim() === '') {
      return refused('invalid-input', 'enrol needs a project id');
    }
    if (!mission || typeof mission.id !== 'string' || mission.id.trim() === '' || typeof mission.version !== 'string' || mission.version.trim() === '') {
      return refused('invalid-input', 'enrol needs a loaded mission with an id and version');
    }
    if (!Array.isArray(mission.chapters) || mission.chapters.length === 0) {
      return refused('invalid-input', `mission "${mission.id}" has no chapters to enrol`);
    }
    if (options.completionPath !== undefined && (typeof options.completionPath !== 'string' || !(MISSION_COMPLETION_PATH_SET as readonly string[]).includes(options.completionPath))) {
      return refused('invalid-input', `completion path "${String(options.completionPath)}" is not a known completion route`);
    }
    try {
      store.insertMissionEnrolment({
        projectId,
        missionId: mission.id,
        missionVersion: mission.version,
        completionPath: options.completionPath ?? 'local',
        chapters: mission.chapters.map((c, i) => ({ id: c.id, position: i })),
      });
    } catch (err) {
      const existing = store.getMissionEnrolment(projectId, mission.id);
      if (existing && existing.missionVersion === mission.version) {
        const snapshot = loadSnapshot(projectId, mission.id);
        if (snapshot) return ok(snapshot);
      }
      if (existing) {
        return refused(
          'version-conflict',
          `mission "${mission.id}" is pinned at version ${existing.missionVersion} for project "${projectId}"; refusing version ${mission.version}`,
        );
      }
      return refused('invalid-input', `enrol failed: ${errText(err)}`);
    }
    const snapshot = loadSnapshot(projectId, mission.id);
    if (!snapshot) return refused('invalid-input', `enrol failed: enrolment for mission "${mission.id}" was not recorded`);
    return ok(snapshot);
  }

  function getProgress(projectId: string, missionId: string): MissionProgressSnapshot | null {
    if (typeof projectId !== 'string' || projectId.trim() === '' || typeof missionId !== 'string' || missionId.trim() === '') return null;
    return loadSnapshot(projectId, missionId);
  }

  function recordDecision(
    projectId: string,
    missionId: string,
    key: string,
    value: string,
  ): ProgressOutcome<Record<string, string>> {
    if (typeof key !== 'string' || key.trim() === '' || key.length > 256 || typeof value !== 'string' || value.length > 2000) {
      return refused('invalid-input', 'decision needs a non-empty key (<=256 chars) and a value (<=2000 chars)');
    }
    try {
      const enrolment = store.recordMissionDecision(projectId, missionId, { [key]: value });
      return ok({ ...enrolment.decisions });
    } catch (err) {
      return refused('no-enrolment', errText(err));
    }
  }

  function transition(
    projectId: string,
    missionId: string,
    chapterId: string,
    allowedFrom: readonly ChapterState[],
    apply: (row: StoredMissionChapter) => { state: ChapterState; evidence?: readonly string[]; detail?: string | null },
    verb: string,
  ): ProgressOutcome<ChapterProgress> {
    const row = store.getMissionChapter(projectId, missionId, chapterId);
    if (!row) {
      const enrolment = store.getMissionEnrolment(projectId, missionId);
      if (!enrolment) return refused('no-enrolment', `no enrolment for project "${projectId}" mission "${missionId}"`);
      return refused('unknown-chapter', `chapter "${chapterId}" is not in mission "${missionId}" for project "${projectId}"`);
    }
    if (!allowedFrom.includes(row.state)) {
      return refused('invalid-transition', `cannot ${verb} chapter "${chapterId}" from state ${row.state}`);
    }
    try {
      const next = apply(row);
      const saved = store.setMissionChapterState(projectId, missionId, chapterId, next);
      return ok(toChapterProgress(saved));
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  function startChapter(projectId: string, missionId: string, chapterId: string): ProgressOutcome<ChapterProgress> {
    return transition(projectId, missionId, chapterId, ['not-started', 'blocked', 'needs-revision'], () => ({ state: 'in-progress', detail: null }), 'start');
  }

  function blockChapter(projectId: string, missionId: string, chapterId: string): ProgressOutcome<ChapterProgress> {
    return transition(projectId, missionId, chapterId, ['in-progress', 'needs-revision'], () => ({ state: 'blocked' }), 'block');
  }

  function completeChapter(projectId: string, missionId: string, chapterId: string): ProgressOutcome<ChapterProgress> {
    return transition(projectId, missionId, chapterId, ['verified'], () => ({ state: 'completed' }), 'complete');
  }

  async function verifyChapter(
    projectId: string,
    mission: Mission,
    chapterId: string,
    params: RegisteredCheckParams,
    ctx: CheckRunContext,
  ): Promise<ProgressOutcome<VerifyChapterOutcome>> {
    const chapter: MissionChapter | undefined = mission?.chapters?.find((c) => c.id === chapterId);
    if (!chapter) return refused('unknown-chapter', `chapter "${chapterId}" is not in mission "${mission?.id ?? '?'}"`);
    const row = store.getMissionChapter(projectId, mission.id, chapterId);
    if (!row) {
      const enrolment = store.getMissionEnrolment(projectId, mission.id);
      if (!enrolment) return refused('no-enrolment', `no enrolment for project "${projectId}" mission "${mission.id}"`);
      return refused('unknown-chapter', `chapter "${chapterId}" is not enrolled for project "${projectId}" mission "${mission.id}"`);
    }
    if (row.state !== 'in-progress') {
      return refused('invalid-transition', `cannot verify chapter "${chapterId}" from state ${row.state}; start it first`);
    }
    const outcome = await runRegisteredChecks(chapter.checks, params, ctx);
    if (outcome.passed) {
      const saved = store.setMissionChapterState(projectId, mission.id, chapterId, {
        state: 'verified',
        evidence: chapter.evidence,
        detail: null,
      });
      return ok({ chapter: toChapterProgress(saved), passed: true, results: outcome.results });
    }
    const failures = outcome.results.filter((r) => !r.passed);
    const detail = truncate(
      failures.map((r) => `${r.check}: ${r.detail}`).join('; ') || 'checks failed',
    );
    const saved = store.setMissionChapterState(projectId, mission.id, chapterId, { state: 'in-progress', detail });
    return ok({ chapter: toChapterProgress(saved), passed: false, results: outcome.results });
  }

  function reopenChapter(
    projectId: string,
    mission: Mission,
    chapterId: string,
  ): ProgressOutcome<ReopenChapterOutcome> {
    if (!mission?.chapters?.some((c) => c.id === chapterId)) {
      return refused('unknown-chapter', `chapter "${chapterId}" is not in mission "${mission?.id ?? '?'}"`);
    }
    const row = store.getMissionChapter(projectId, mission.id, chapterId);
    if (!row) {
      const enrolment = store.getMissionEnrolment(projectId, mission.id);
      if (!enrolment) return refused('no-enrolment', `no enrolment for project "${projectId}" mission "${mission.id}"`);
      return refused('unknown-chapter', `chapter "${chapterId}" is not enrolled for project "${projectId}" mission "${mission.id}"`);
    }
    if (row.state !== 'verified' && row.state !== 'completed') {
      return refused('invalid-transition', `cannot reopen chapter "${chapterId}" from state ${row.state}`);
    }
    const downstream = affectedChapterIds(mission, chapterId);
    let flipped: string[] = [];
    try {
      flipped = store.flagMissionChaptersNeedsRevision(
        projectId,
        mission.id,
        downstream,
        truncate(`needs revision: ${chapterId} was reopened`),
      );
      const saved = store.setMissionChapterState(projectId, mission.id, chapterId, {
        state: 'in-progress',
        detail: null,
      });
      const packOrder = new Map(mission.chapters.map((c, i) => [c.id, i] as const));
      flipped = [...flipped].sort((a, b) => (packOrder.get(a) ?? 0) - (packOrder.get(b) ?? 0));
      return ok({ chapter: toChapterProgress(saved), needsRevision: flipped });
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  function resetMission(projectId: string, missionId: string): ProgressOutcome<boolean> {
    if (typeof projectId !== 'string' || projectId.trim() === '' || typeof missionId !== 'string' || missionId.trim() === '') {
      return refused('invalid-input', 'reset needs a project id and a mission id');
    }
    try {
      return ok(store.deleteMissionEnrolment(projectId, missionId));
    } catch (err) {
      return refused('invalid-input', errText(err));
    }
  }

  return { enrol, getProgress, recordDecision, startChapter, blockChapter, verifyChapter, completeChapter, reopenChapter, resetMission };
}
