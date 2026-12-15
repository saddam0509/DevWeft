// Weak-topic derivation and the learner-owned revision cadence schedule
// (learning-retention-and-knowledge task 3.1, DW-026/DW-022/DW-021; EDU-19;
// AC-32; ADR-022/026/035; design D3/D4).
//
// Weakness is derived ONLY from settled evidence states (design D3): the
// latest attempt on a topic failed, a chapter is in `needs-revision`, an
// instance sits in `needs-reassessment` for that topic, or the latest
// rubric level for the topic's competency is below `demonstrated`. Elapsed
// time, reading/attempt counts and model judgement are never inputs, and
// no numeric retention score is produced — the derived shape has no field
// that could carry one. Derivation is read-only: it reads settled
// attempt/chapter/instance/assessment records and mutates nothing.
//
// The cadence schedule (design D4) is a learner-owned setting, off by
// default: the learner sets the interval and daily bound, and can
// pause/postpone/disable globally or per topic. Off means off (AC-32): the
// schedule functions return no prompts and store no schedule records, and
// this module has no model or network seam at all, so a disabled schedule
// can make no background request by construction. Prompts are in-app
// surfaces only, carry no streak/loss framing, and postponing moves only
// that topic's `nextDueAt` — progress and evidence records are never
// touched from here. A topic that is no longer weak never prompts, even
// when its scheduled moment has arrived.
//
// Persistence follows the presets.ts/sign-off.ts seam precedent: an
// injected `RevisionScheduleStore` port with an in-memory adapter (tests)
// and a JSON-file adapter (durable learner rows today); a Store-migration
// binding can land behind the same seam without changing callers.
// Outcomes are values, never throws, mirroring assessment.ts/instances.ts.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { RUBRIC_LEVELS, type RubricLevel } from './assessment.ts';
import { CHAPTER_STATES } from './progress.ts';

/** The four settled evidence states that may mark a topic weak (design D3). */
export const WEAKNESS_TRIGGERS = [
  'failed-attempt',
  'chapter-needs-revision',
  'instance-needs-reassessment',
  'rubric-below-demonstrated',
] as const;

export type WeaknessTrigger = (typeof WEAKNESS_TRIGGERS)[number];

const TRIGGER_SET: ReadonlySet<string> = new Set(WEAKNESS_TRIGGERS);

/** Global cadence modes (design D4): off by default, learner-controlled. */
export const REVISION_GLOBAL_MODES = ['off', 'enabled', 'paused'] as const;
export type RevisionGlobalMode = (typeof REVISION_GLOBAL_MODES)[number];
const GLOBAL_MODE_SET: ReadonlySet<string> = new Set(REVISION_GLOBAL_MODES);

/** Per-topic cadence controls (design D4), on top of the global mode. */
export const REVISION_TOPIC_CONTROLS = ['none', 'paused', 'disabled'] as const;
export type RevisionTopicControl = (typeof REVISION_TOPIC_CONTROLS)[number];
const TOPIC_CONTROL_SET: ReadonlySet<string> = new Set(REVISION_TOPIC_CONTROLS);

/** Label carried by every due prompt: optional, in-app only (design D4). */
export const REVISION_PROMPT_LABEL = 'revision prompt (optional, in-app only)' as const;

/** One settled reason a topic is weak, naming its source state. */
export interface WeaknessReason {
  trigger: WeaknessTrigger;
  detail: string;
}

/**
 * One revision-eligible topic, derived from settled evidence only. The
 * shape deliberately carries no score, count or judgement field: reasons
 * name the settled states, `evidenceRefs` links the records behind them.
 */
export interface WeakTopic {
  topicId: string;
  reasons: WeaknessReason[];
  evidenceRefs: string[];
}

/** One recorded attempt as derivation sees it (settled instance records). */
export interface WeakAttemptInput {
  topicId: string;
  outcome: string;
  detail?: string | null;
  evidenceRefs?: readonly string[];
  createdAt: number;
}

/** One chapter progress row as derivation sees it (settled progress). */
export interface WeakChapterInput {
  topicId: string;
  state: string;
  detail?: string | null;
}

/** One instance's derived lifecycle as derivation sees it (settled). */
export interface WeakInstanceInput {
  state: string;
  needsReassessmentTopicIds?: readonly string[];
}

/** One assessment record as derivation sees it (settled rubric records). */
export interface WeakAssessmentInput {
  topicId: string;
  level: string;
  evidenceHashes?: readonly string[];
  createdAt: number;
}

/** The settled records derivation reads. Activity such as reading time,
 *  elapsed time or prompt counts has no field here by construction. */
export interface WeakTopicEvidence {
  attempts?: readonly WeakAttemptInput[];
  chapters?: readonly WeakChapterInput[];
  instances?: readonly WeakInstanceInput[];
  assessments?: readonly WeakAssessmentInput[];
}

/** Learner-set cadence values (design D4): never invented defaults. */
export interface RevisionCadence {
  intervalDays: number;
  maxPromptsPerDay: number;
}

/** The global cadence setting for one learner scope. */
export interface RevisionGlobalSetting {
  scopeId: string;
  mode: RevisionGlobalMode;
  cadence: RevisionCadence | null;
  updatedAt: number;
}

/** One topic's schedule row: learner-owned scheduling state only. */
export interface RevisionTopicRecord {
  scopeId: string;
  topicId: string;
  control: RevisionTopicControl;
  /** Epoch ms of the next in-app prompt, or `null` before first scheduling. */
  nextDueAt: number | null;
  lastPromptedAt: number | null;
  updatedAt: number;
}

/** One due in-app revision prompt. `surface` is always `'in-app'`: no OS
 *  notification, email or external push exists in this path (design D4). */
export interface DueRevisionPrompt {
  topicId: string;
  surface: 'in-app';
  label: typeof REVISION_PROMPT_LABEL;
  nextDueAt: number;
  reasons: WeaknessReason[];
  evidenceRefs: string[];
}

/** Why a schedule operation refused — closed set, stable for callers. */
export type RevisionScheduleRefusalReason = 'invalid-input' | 'schedule-off';

/** Outcome of a schedule operation: a value, or a refusal with its reason. */
export type RevisionScheduleOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: RevisionScheduleRefusalReason; detail: string };

/**
 * Persistence port for cadence settings and topic schedules. Reads/writes
 * are scoped by learner `scopeId`; the in-memory and JSON-file adapters
 * below deep-copy both ways so stored rows can never be mutated through a
 * returned record.
 */
export interface RevisionScheduleStore {
  loadGlobal(scopeId: string): RevisionGlobalSetting | null;
  saveGlobal(setting: RevisionGlobalSetting): void;
  loadTopic(scopeId: string, topicId: string): RevisionTopicRecord | null;
  saveTopic(record: RevisionTopicRecord): void;
  loadForScope(scopeId: string): RevisionTopicRecord[];
}

/** The revision cadence schedule port (design D4). */
export interface RevisionSchedule {
  /** The stored global setting, or the off-by-default view when unset. */
  getGlobal(scopeId: string): RevisionGlobalSetting;
  /** Store the learner's cadence values; mode is unchanged. */
  setCadence(scopeId: string, cadence: RevisionCadence): RevisionScheduleOutcome<RevisionGlobalSetting>;
  /** Enable prompts under the stored cadence; refused without one. */
  enable(scopeId: string): RevisionScheduleOutcome<RevisionGlobalSetting>;
  /** Pause globally (an enabled schedule only; off stays off). */
  pause(scopeId: string): RevisionScheduleOutcome<RevisionGlobalSetting>;
  /** Disable globally: no prompts, no scheduling, no requests (AC-32). */
  disable(scopeId: string): RevisionScheduleOutcome<RevisionGlobalSetting>;
  /** Pause one topic's prompts; creates the control row when absent. */
  pauseTopic(scopeId: string, topicId: string): RevisionScheduleOutcome<RevisionTopicRecord>;
  /** Disable one topic's prompts; creates the control row when absent. */
  disableTopic(scopeId: string, topicId: string): RevisionScheduleOutcome<RevisionTopicRecord>;
  /** Clear a topic's pause/disable control back to none. */
  clearTopicControl(scopeId: string, topicId: string): RevisionScheduleOutcome<RevisionTopicRecord>;
  /**
   * Schedule every weak topic not yet scheduled at `nowMs + interval`.
   * Existing rows (including postponements) are kept verbatim. While the
   * schedule is off/paused or has no cadence, nothing is scheduled or
   * stored and the result is empty.
   */
  scheduleWeakTopics(scopeId: string, topics: readonly WeakTopic[], nowMs: number): RevisionTopicRecord[];
  /**
   * Prompts due at `nowMs`: weak topics whose schedule moment arrived,
   * not paused/disabled, within the learner's daily bound. Empty while
   * off/paused, and empty for topics that are no longer weak.
   */
  duePrompts(scopeId: string, topics: readonly WeakTopic[], nowMs: number): DueRevisionPrompt[];
  /** Record a prompt delivery: stamps the day count, reschedules +interval. */
  markPrompted(scopeId: string, topicId: string, nowMs: number): RevisionScheduleOutcome<RevisionTopicRecord>;
  /** Move only this topic's `nextDueAt` by whole days; nothing else changes. */
  postpone(scopeId: string, topicId: string, days: number, nowMs: number): RevisionScheduleOutcome<RevisionTopicRecord>;
}

/** Options for `createRevisionSchedule`. */
export interface RevisionScheduleOptions {
  store: RevisionScheduleStore;
  /** Injectable clock (epoch ms) for setting timestamps; default `Date.now`. */
  now?: () => number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DETAIL_MAX = 2000;

const CHAPTER_STATE_SET: ReadonlySet<string> = new Set(CHAPTER_STATES);
const RUBRIC_SET: ReadonlySet<string> = new Set(RUBRIC_LEVELS);
const BELOW_DEMONSTRATED: ReadonlySet<RubricLevel> = new Set(['not-evidenced', 'developing']);

function ok<T>(value: T): RevisionScheduleOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: RevisionScheduleRefusalReason, detail: string): RevisionScheduleOutcome<T> {
  return { status: 'refused', reason, detail };
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function validReasonDetail(detail: string | null | undefined, fallback: string): string {
  return nonEmpty(detail) ? truncate(detail) : fallback;
}

function isPositiveInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 1;
}

function isFiniteMs(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function dayKey(ms: number): number {
  return Math.floor(ms / DAY_MS);
}

/**
 * Derive weak topics from settled evidence records ONLY (design D3).
 *
 * - Attempts: the latest attempt per topic (by `createdAt`, array order
 *   breaking ties) decides; it marks the topic weak only when `failed`.
 *   `attempted` (reading/activity without evidence) never marks weakness.
 * - Chapters: a chapter currently `needs-revision` marks its topic weak.
 * - Instances: an instance in `needs-reassessment` marks each of its
 *   undermined topics weak; other states never do.
 * - Assessments: the latest rubric record per topic decides; a level below
 *   `demonstrated` (`not-evidenced`/`developing`) marks the topic weak.
 *
 * Unknown outcomes/states/levels are not evidence and derive nothing.
 * Topics merge every settled reason they carry, in trigger order, with the
 * linked evidence refs unioned. Output is sorted by topic id.
 */
export function deriveWeakTopics(evidence: WeakTopicEvidence): WeakTopic[] {
  const reasonsByTopic = new Map<string, Map<WeaknessTrigger, string>>();
  const refsByTopic = new Map<string, Set<string>>();

  function note(topicId: string, trigger: WeaknessTrigger, detail: string, refs: readonly string[] = []): void {
    let byTrigger = reasonsByTopic.get(topicId);
    if (!byTrigger) {
      byTrigger = new Map();
      reasonsByTopic.set(topicId, byTrigger);
    }
    if (!byTrigger.has(trigger)) byTrigger.set(trigger, truncate(detail));
    let refsSet = refsByTopic.get(topicId);
    if (!refsSet) {
      refsSet = new Set();
      refsByTopic.set(topicId, refsSet);
    }
    for (const ref of refs) if (nonEmpty(ref)) refsSet.add(ref);
  }

  // Attempts: latest settled outcome per topic wins.
  const latestAttempt = new Map<string, WeakAttemptInput>();
  for (const attempt of evidence?.attempts ?? []) {
    if (!attempt || !nonEmpty(attempt.topicId) || !isFiniteMs(attempt.createdAt)) continue;
    const prior = latestAttempt.get(attempt.topicId);
    if (!prior || attempt.createdAt >= prior.createdAt) latestAttempt.set(attempt.topicId, attempt);
  }
  for (const attempt of latestAttempt.values()) {
    if (attempt.outcome === 'failed') {
      note(
        attempt.topicId,
        'failed-attempt',
        validReasonDetail(attempt.detail, 'latest attempt failed its checks'),
        attempt.evidenceRefs ?? [],
      );
    }
  }

  // Chapters: only the settled `needs-revision` state counts.
  for (const chapter of evidence?.chapters ?? []) {
    if (!chapter || !nonEmpty(chapter.topicId) || !CHAPTER_STATE_SET.has(String(chapter.state))) continue;
    if (chapter.state === 'needs-revision') {
      note(
        chapter.topicId,
        'chapter-needs-revision',
        validReasonDetail(chapter.detail, 'chapter is needs-revision'),
      );
    }
  }

  // Instances: only `needs-reassessment` (with its undermined topics).
  for (const instance of evidence?.instances ?? []) {
    if (!instance || instance.state !== 'needs-reassessment') continue;
    for (const topicId of instance.needsReassessmentTopicIds ?? []) {
      if (nonEmpty(topicId)) {
        note(topicId, 'instance-needs-reassessment', 'instance needs reassessment for this topic');
      }
    }
  }

  // Assessments: latest rubric record per topic decides, below `demonstrated`.
  const latestAssessment = new Map<string, WeakAssessmentInput>();
  for (const assessment of evidence?.assessments ?? []) {
    if (!assessment || !nonEmpty(assessment.topicId) || !isFiniteMs(assessment.createdAt)) continue;
    if (!RUBRIC_SET.has(String(assessment.level))) continue;
    const prior = latestAssessment.get(assessment.topicId);
    if (!prior || assessment.createdAt >= prior.createdAt) latestAssessment.set(assessment.topicId, assessment);
  }
  for (const assessment of latestAssessment.values()) {
    const level = assessment.level as RubricLevel;
    if (BELOW_DEMONSTRATED.has(level)) {
      note(
        assessment.topicId,
        'rubric-below-demonstrated',
        `rubric level ${level} is below demonstrated`,
        assessment.evidenceHashes ?? [],
      );
    }
  }

  const topics: WeakTopic[] = [];
  for (const [topicId, byTrigger] of reasonsByTopic) {
    const reasons: WeaknessReason[] = WEAKNESS_TRIGGERS.filter((t) => byTrigger.has(t)).map(
      (trigger) => ({ trigger, detail: byTrigger.get(trigger) as string }),
    );
    topics.push({
      topicId,
      reasons,
      evidenceRefs: [...(refsByTopic.get(topicId) ?? [])].sort(),
    });
  }
  topics.sort((a, b) => (a.topicId < b.topicId ? -1 : a.topicId > b.topicId ? 1 : 0));
  return topics;
}

function copyCadence(cadence: RevisionCadence | null): RevisionCadence | null {
  return cadence === null ? null : { intervalDays: cadence.intervalDays, maxPromptsPerDay: cadence.maxPromptsPerDay };
}

function copyGlobal(setting: RevisionGlobalSetting): RevisionGlobalSetting {
  return { scopeId: setting.scopeId, mode: setting.mode, cadence: copyCadence(setting.cadence), updatedAt: setting.updatedAt };
}

function copyTopic(record: RevisionTopicRecord): RevisionTopicRecord {
  return {
    scopeId: record.scopeId,
    topicId: record.topicId,
    control: record.control,
    nextDueAt: record.nextDueAt,
    lastPromptedAt: record.lastPromptedAt,
    updatedAt: record.updatedAt,
  };
}

function topicKey(scopeId: string, topicId: string): string {
  return `${scopeId}\0${topicId}`;
}

/** In-memory store: deep copies both ways, insertion order for topics. */
export function createMemoryRevisionScheduleStore(): RevisionScheduleStore {
  const globals = new Map<string, RevisionGlobalSetting>();
  const topics = new Map<string, RevisionTopicRecord>();
  return {
    loadGlobal(scopeId) {
      const found = globals.get(scopeId);
      return found ? copyGlobal(found) : null;
    },
    saveGlobal(setting) {
      globals.set(setting.scopeId, copyGlobal(setting));
    },
    loadTopic(scopeId, topicId) {
      const found = topics.get(topicKey(scopeId, topicId));
      return found ? copyTopic(found) : null;
    },
    saveTopic(record) {
      topics.set(topicKey(record.scopeId, record.topicId), copyTopic(record));
    },
    loadForScope(scopeId) {
      const out: RevisionTopicRecord[] = [];
      for (const record of topics.values()) {
        if (record.scopeId === scopeId) out.push(copyTopic(record));
      }
      return out;
    },
  };
}

function isCadenceShape(v: unknown): v is RevisionCadence {
  if (v === null || typeof v !== 'object') return false;
  const c = v as { intervalDays?: unknown; maxPromptsPerDay?: unknown };
  return isPositiveInt(c.intervalDays) && isPositiveInt(c.maxPromptsPerDay);
}

function sanitizeGlobal(v: unknown): RevisionGlobalSetting | null {
  if (v === null || typeof v !== 'object') return null;
  const g = v as { scopeId?: unknown; mode?: unknown; cadence?: unknown; updatedAt?: unknown };
  if (!nonEmpty(g.scopeId) || !GLOBAL_MODE_SET.has(String(g.mode))) return null;
  const cadence = g.cadence === null || g.cadence === undefined ? null : isCadenceShape(g.cadence) ? copyCadence(g.cadence) : null;
  if (g.cadence !== null && g.cadence !== undefined && cadence === null) return null;
  return {
    scopeId: g.scopeId,
    mode: g.mode as RevisionGlobalMode,
    cadence,
    updatedAt: isFiniteMs(g.updatedAt) ? (g.updatedAt as number) : 0,
  };
}

function sanitizeTopic(v: unknown): RevisionTopicRecord | null {
  if (v === null || typeof v !== 'object') return null;
  const r = v as {
    scopeId?: unknown;
    topicId?: unknown;
    control?: unknown;
    nextDueAt?: unknown;
    lastPromptedAt?: unknown;
    updatedAt?: unknown;
  };
  if (!nonEmpty(r.scopeId) || !nonEmpty(r.topicId) || !TOPIC_CONTROL_SET.has(String(r.control))) return null;
  if (r.nextDueAt !== null && r.nextDueAt !== undefined && !isFiniteMs(r.nextDueAt)) return null;
  if (r.lastPromptedAt !== null && r.lastPromptedAt !== undefined && !isFiniteMs(r.lastPromptedAt)) return null;
  return {
    scopeId: r.scopeId,
    topicId: r.topicId,
    control: r.control as RevisionTopicControl,
    nextDueAt: r.nextDueAt == null ? null : (r.nextDueAt as number),
    lastPromptedAt: r.lastPromptedAt == null ? null : (r.lastPromptedAt as number),
    updatedAt: isFiniteMs(r.updatedAt) ? (r.updatedAt as number) : 0,
  };
}

/**
 * JSON-file store: durable learner-owned schedule rows in one local file
 * (presets.ts precedent). A missing or corrupted file reads as empty —
 * fail-safe to the off default, never to invented prompts.
 */
export function createJsonFileRevisionScheduleStore(filePath: string): RevisionScheduleStore {
  function readAll(): { globals: Map<string, RevisionGlobalSetting>; topics: Map<string, RevisionTopicRecord> } {
    const globals = new Map<string, RevisionGlobalSetting>();
    const topics = new Map<string, RevisionTopicRecord>();
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    } catch {
      return { globals, topics };
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return { globals, topics };
    const root = parsed as { globals?: unknown; topics?: unknown };
    if (Array.isArray(root.globals)) {
      for (const entry of root.globals) {
        const setting = sanitizeGlobal(entry);
        if (setting) globals.set(setting.scopeId, setting);
      }
    }
    if (Array.isArray(root.topics)) {
      for (const entry of root.topics) {
        const record = sanitizeTopic(entry);
        if (record) topics.set(topicKey(record.scopeId, record.topicId), record);
      }
    }
    return { globals, topics };
  }

  function writeAll(state: { globals: Map<string, RevisionGlobalSetting>; topics: Map<string, RevisionTopicRecord> }): void {
    const globals = [...state.globals.values()].sort((a, b) => (a.scopeId < b.scopeId ? -1 : 1)).map(copyGlobal);
    const topics = [...state.topics.values()]
      .sort((a, b) => (a.scopeId === b.scopeId ? (a.topicId < b.topicId ? -1 : 1) : a.scopeId < b.scopeId ? -1 : 1))
      .map(copyTopic);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, `${JSON.stringify({ globals, topics }, null, 2)}\n`, 'utf8');
  }

  return {
    loadGlobal(scopeId) {
      const found = readAll().globals.get(scopeId);
      return found ? copyGlobal(found) : null;
    },
    saveGlobal(setting) {
      const state = readAll();
      state.globals.set(setting.scopeId, copyGlobal(setting));
      writeAll(state);
    },
    loadTopic(scopeId, topicId) {
      const found = readAll().topics.get(topicKey(scopeId, topicId));
      return found ? copyTopic(found) : null;
    },
    saveTopic(record) {
      const state = readAll();
      state.topics.set(topicKey(record.scopeId, record.topicId), copyTopic(record));
      writeAll(state);
    },
    loadForScope(scopeId) {
      const out: RevisionTopicRecord[] = [];
      for (const record of readAll().topics.values()) {
        if (record.scopeId === scopeId) out.push(copyTopic(record));
      }
      return out;
    },
  };
}

/** Create the revision cadence schedule port over one injected store. */
export function createRevisionSchedule(options: RevisionScheduleOptions): RevisionSchedule {
  const { store } = options;
  const now = options.now ?? Date.now;

  function defaultGlobal(scopeId: string): RevisionGlobalSetting {
    return { scopeId, mode: 'off', cadence: null, updatedAt: 0 };
  }

  function loadGlobalOrDefault(scopeId: string): RevisionGlobalSetting {
    try {
      return store.loadGlobal(scopeId) ?? defaultGlobal(scopeId);
    } catch {
      return defaultGlobal(scopeId);
    }
  }

  function saveGlobal(setting: RevisionGlobalSetting): RevisionGlobalSetting {
    store.saveGlobal(setting);
    return copyGlobal(setting);
  }

  function getGlobal(scopeId: string): RevisionGlobalSetting {
    if (!nonEmpty(scopeId)) return defaultGlobal(typeof scopeId === 'string' ? scopeId : '');
    return loadGlobalOrDefault(scopeId);
  }

  function setCadence(scopeId: string, cadence: RevisionCadence): RevisionScheduleOutcome<RevisionGlobalSetting> {
    if (!nonEmpty(scopeId)) return refused('invalid-input', 'setCadence needs a learner scope id');
    if (!cadence || typeof cadence !== 'object' || !isPositiveInt(cadence.intervalDays) || !isPositiveInt(cadence.maxPromptsPerDay)) {
      return refused(
        'invalid-input',
        'setCadence needs learner-set values: intervalDays and maxPromptsPerDay as positive whole numbers (no invented defaults)',
      );
    }
    try {
      const current = loadGlobalOrDefault(scopeId);
      return ok(
        saveGlobal({
          scopeId,
          mode: current.mode,
          cadence: { intervalDays: cadence.intervalDays, maxPromptsPerDay: cadence.maxPromptsPerDay },
          updatedAt: now(),
        }),
      );
    } catch (err) {
      return refused('invalid-input', `setCadence failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function enable(scopeId: string): RevisionScheduleOutcome<RevisionGlobalSetting> {
    if (!nonEmpty(scopeId)) return refused('invalid-input', 'enable needs a learner scope id');
    try {
      const current = loadGlobalOrDefault(scopeId);
      if (current.cadence === null) {
        return refused(
          'invalid-input',
          'enable needs a learner-set cadence first: revision stays off rather than inventing an interval',
        );
      }
      return ok(saveGlobal({ ...current, mode: 'enabled', updatedAt: now() }));
    } catch (err) {
      return refused('invalid-input', `enable failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function pause(scopeId: string): RevisionScheduleOutcome<RevisionGlobalSetting> {
    if (!nonEmpty(scopeId)) return refused('invalid-input', 'pause needs a learner scope id');
    try {
      const current = loadGlobalOrDefault(scopeId);
      if (current.mode !== 'enabled') return ok(copyGlobal(current));
      return ok(saveGlobal({ ...current, mode: 'paused', updatedAt: now() }));
    } catch (err) {
      return refused('invalid-input', `pause failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function disable(scopeId: string): RevisionScheduleOutcome<RevisionGlobalSetting> {
    if (!nonEmpty(scopeId)) return refused('invalid-input', 'disable needs a learner scope id');
    try {
      const current = loadGlobalOrDefault(scopeId);
      return ok(saveGlobal({ ...current, mode: 'off', updatedAt: now() }));
    } catch (err) {
      return refused('invalid-input', `disable failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function setTopicControl(
    scopeId: string,
    topicId: string,
    control: RevisionTopicControl,
    verb: string,
    createIfAbsent: boolean,
  ): RevisionScheduleOutcome<RevisionTopicRecord> {
    if (!nonEmpty(scopeId) || !nonEmpty(topicId)) {
      return refused('invalid-input', `${verb} needs a learner scope id and a topic id`);
    }
    try {
      const existing = store.loadTopic(scopeId, topicId);
      if (existing === null && !createIfAbsent) {
        return refused('invalid-input', `${verb}: no schedule record for topic "${topicId}" in this scope`);
      }
      const next: RevisionTopicRecord = existing ?? {
        scopeId,
        topicId,
        control,
        nextDueAt: null,
        lastPromptedAt: null,
        updatedAt: now(),
      };
      if (existing !== null) {
        next.control = control;
        next.updatedAt = now();
      }
      store.saveTopic(next);
      return ok(copyTopic(next));
    } catch (err) {
      return refused('invalid-input', `${verb} failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function pauseTopic(scopeId: string, topicId: string): RevisionScheduleOutcome<RevisionTopicRecord> {
    return setTopicControl(scopeId, topicId, 'paused', 'pauseTopic', true);
  }

  function disableTopic(scopeId: string, topicId: string): RevisionScheduleOutcome<RevisionTopicRecord> {
    return setTopicControl(scopeId, topicId, 'disabled', 'disableTopic', true);
  }

  function clearTopicControl(scopeId: string, topicId: string): RevisionScheduleOutcome<RevisionTopicRecord> {
    return setTopicControl(scopeId, topicId, 'none', 'clearTopicControl', false);
  }

  function scheduleWeakTopics(scopeId: string, topics: readonly WeakTopic[], nowMs: number): RevisionTopicRecord[] {
    if (!nonEmpty(scopeId) || !isFiniteMs(nowMs) || !Array.isArray(topics)) return [];
    const global = loadGlobalOrDefault(scopeId);
    // AC-32: off/paused (or cadence-less) schedules nothing and stores nothing.
    if (global.mode !== 'enabled' || global.cadence === null) return [];
    const intervalMs = global.cadence.intervalDays * DAY_MS;
    const out: RevisionTopicRecord[] = [];
    const seen = new Set<string>();
    for (const topic of topics) {
      if (!topic || !nonEmpty(topic.topicId) || seen.has(topic.topicId)) continue;
      seen.add(topic.topicId);
      let record = store.loadTopic(scopeId, topic.topicId);
      if (record === null) {
        record = {
          scopeId,
          topicId: topic.topicId,
          control: 'none',
          nextDueAt: nowMs + intervalMs,
          lastPromptedAt: null,
          updatedAt: nowMs,
        };
        store.saveTopic(record);
      } else if (record.nextDueAt === null) {
        // A control row created before scheduling takes its first due time
        // now; an already-scheduled row (even postponed) is never reset.
        record = { ...record, nextDueAt: nowMs + intervalMs, updatedAt: nowMs };
        store.saveTopic(record);
      }
      out.push(copyTopic(record));
    }
    return out;
  }

  function duePrompts(scopeId: string, topics: readonly WeakTopic[], nowMs: number): DueRevisionPrompt[] {
    if (!nonEmpty(scopeId) || !isFiniteMs(nowMs) || !Array.isArray(topics)) return [];
    const global = loadGlobalOrDefault(scopeId);
    if (global.mode !== 'enabled' || global.cadence === null) return [];
    const weakById = new Map<string, WeakTopic>();
    for (const topic of topics) {
      if (topic && nonEmpty(topic.topicId) && !weakById.has(topic.topicId)) weakById.set(topic.topicId, topic);
    }
    if (weakById.size === 0) return [];
    const records = store.loadForScope(scopeId);
    const today = dayKey(nowMs);
    const promptedToday = records.filter(
      (r) => r.lastPromptedAt !== null && dayKey(r.lastPromptedAt) === today,
    ).length;
    const remaining = global.cadence.maxPromptsPerDay - promptedToday;
    if (remaining <= 0) return [];
    const due = records
      .filter(
        (r) =>
          r.control === 'none' &&
          r.nextDueAt !== null &&
          r.nextDueAt <= nowMs &&
          weakById.has(r.topicId),
      )
      .sort((a, b) => (a.nextDueAt as number) - (b.nextDueAt as number) || (a.topicId < b.topicId ? -1 : 1));
    return due.slice(0, remaining).map((record) => {
      const topic = weakById.get(record.topicId) as WeakTopic;
      return {
        topicId: record.topicId,
        surface: 'in-app' as const,
        label: REVISION_PROMPT_LABEL,
        nextDueAt: record.nextDueAt as number,
        reasons: topic.reasons.map((r) => ({ trigger: r.trigger, detail: r.detail })),
        evidenceRefs: [...topic.evidenceRefs],
      };
    });
  }

  function markPrompted(scopeId: string, topicId: string, nowMs: number): RevisionScheduleOutcome<RevisionTopicRecord> {
    if (!nonEmpty(scopeId) || !nonEmpty(topicId) || !isFiniteMs(nowMs)) {
      return refused('invalid-input', 'markPrompted needs a learner scope id, a topic id and a timestamp');
    }
    try {
      const global = loadGlobalOrDefault(scopeId);
      if (global.mode !== 'enabled' || global.cadence === null) {
        return refused('schedule-off', 'markPrompted: the revision schedule is off or paused, so no prompt can be delivered');
      }
      const record = store.loadTopic(scopeId, topicId);
      if (record === null) {
        return refused('invalid-input', `markPrompted: no schedule record for topic "${topicId}" in this scope`);
      }
      if (record.control !== 'none') {
        return refused('schedule-off', `markPrompted: topic "${topicId}" is ${record.control}, so no prompt can be delivered`);
      }
      const next: RevisionTopicRecord = {
        ...record,
        lastPromptedAt: nowMs,
        nextDueAt: nowMs + global.cadence.intervalDays * DAY_MS,
        updatedAt: nowMs,
      };
      store.saveTopic(next);
      return ok(copyTopic(next));
    } catch (err) {
      return refused('invalid-input', `markPrompted failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function postpone(scopeId: string, topicId: string, days: number, nowMs: number): RevisionScheduleOutcome<RevisionTopicRecord> {
    if (!nonEmpty(scopeId) || !nonEmpty(topicId) || !isPositiveInt(days)) {
      return refused('invalid-input', 'postpone needs a learner scope id, a topic id and a positive whole number of days');
    }
    if (!isFiniteMs(nowMs)) return refused('invalid-input', 'postpone needs a timestamp');
    try {
      const record = store.loadTopic(scopeId, topicId);
      if (record === null) {
        return refused('invalid-input', `postpone: no schedule record for topic "${topicId}" in this scope`);
      }
      // Postponing changes nothing else: only this topic's nextDueAt moves
      // (design D3/D4) — no other field, record, setting, progress or
      // evidence is touched, and no penalty is recorded.
      const base = record.nextDueAt === null ? nowMs : record.nextDueAt;
      const next: RevisionTopicRecord = { ...record, nextDueAt: base + days * DAY_MS };
      store.saveTopic(next);
      return ok(copyTopic(next));
    } catch (err) {
      return refused('invalid-input', `postpone failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return {
    getGlobal,
    setCadence,
    enable,
    pause,
    disable,
    pauseTopic,
    disableTopic,
    clearTopicControl,
    scheduleWeakTopics,
    duePrompts,
    markPrompted,
    postpone,
  };
}
