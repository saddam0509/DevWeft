// Constrained-brief validation (learning-ai-engineering task 2.1,
// DW-026/DW-021/DW-025; EDU-09; ADR-021/026; design D2): delegation is
// taught on DevWeft's own artefacts, brief-first. A delegation exercise
// requires a constrained task definition — goal, files allowed,
// permissions, spend bound, acceptance checks, generation limits and the
// assistance level — validated field-by-field *before any worker action*.
// A brief missing any element (the canonical "fix the bug") is shown
// incomplete naming each gap and is never dispatched; invalid briefs are
// refused before any exercise exists, so there is nothing to dispatch and
// no worker action is recorded. Validating is a pure, deterministic
// function over injected values; `submit` stores only complete briefs,
// and `dispatch` is the single explicit act that reaches the injected
// dispatch seam — exactly once, for a stored brief, never for a refused
// one. Node built-ins only; no store, no network, no execution.
import { REGISTERED_CHECKS } from './missions.ts';
import type { MissionCheckId } from './missions.ts';
import { LEARNING_ASSISTANCE_MODES } from './instances.ts';
import type { LearningAssistance } from './instances.ts';

/** Canonical brief elements, in display order (design D2 + task 2.1). */
export const BRIEF_ELEMENTS = [
  'goal',
  'filesAllowed',
  'permissions',
  'spendBound',
  'acceptanceChecks',
  'generationLimits',
  'assistanceLevel',
] as const;

export type BriefElement = (typeof BRIEF_ELEMENTS)[number];

/** Closed permission vocabulary a brief may request (task 2.1 surface). */
export const BRIEF_PERMISSIONS = [
  'read',
  'write',
  'execute-tests',
  'network-loopback',
] as const;

export type BriefPermission = (typeof BRIEF_PERMISSIONS)[number];

const PERMISSION_SET: ReadonlySet<string> = new Set<string>(BRIEF_PERMISSIONS);
const CHECK_SET: ReadonlySet<string> = new Set<string>(REGISTERED_CHECKS);
const ASSISTANCE_SET: ReadonlySet<string> = new Set<string>(LEARNING_ASSISTANCE_MODES);

/** Maximum rendered-text sizes; refusal beyond these is fail-closed. */
export const MAX_BRIEF_GOAL_CHARS = 2000;
export const MAX_BRIEF_FILES = 64;
export const MAX_BRIEF_CHECKS = 16;
export const MAX_BRIEF_FILE_PATH_CHARS = 512;

/** Why a brief is not dispatchable — closed set, stable for callers. */
export type BriefGapKind = 'missing' | 'invalid' | 'unknown';

/** One named gap: which element, and why it blocks dispatch (design D2). */
export interface BriefGap {
  element: BriefElement;
  kind: BriefGapKind;
  detail: string;
}

/** One acceptance check the host can run (registered ids only). */
export interface BriefAcceptanceCheck {
  check: MissionCheckId;
  params?: Record<string, unknown>;
}

/** The spend bound: free-only, or an explicit cap. Unbounded never validates. */
export interface BriefSpendBound {
  freeOnly: boolean;
  /** Explicit cost cap in minor units; `null` when free-only. */
  maxCostMinorUnits: number | null;
}

/** Generation limits bounding any model-assisted step of the exercise. */
export interface BriefGenerationLimits {
  maxIterations: number;
  maxOutputChars: number;
}

/** The learner-authored constrained task definition (validated surface). */
export interface ConstrainedBrief {
  goal: string;
  filesAllowed: string[];
  permissions: BriefPermission[];
  spendBound: BriefSpendBound;
  acceptanceChecks: BriefAcceptanceCheck[];
  generationLimits: BriefGenerationLimits;
  assistanceLevel: LearningAssistance;
}

/** Raw learner input: every field optional until validated. */
export interface ConstrainedBriefInput {
  goal?: unknown;
  filesAllowed?: unknown;
  permissions?: unknown;
  spendBound?: unknown;
  acceptanceChecks?: unknown;
  generationLimits?: unknown;
  assistanceLevel?: unknown;
}

/** Validation outcome: complete (dispatchable) or incomplete with named gaps. */
export type BriefValidation =
  | { status: 'complete'; dispatchable: true; brief: ConstrainedBrief; gaps: [] }
  | { status: 'incomplete'; dispatchable: false; gaps: BriefGap[] };

/** A stored, validated brief definition on an instance. */
export interface ConstrainedBriefRecord {
  briefId: string;
  instanceId: string;
  /** Only complete briefs are ever stored. */
  dispatchable: true;
  brief: ConstrainedBrief;
  submittedAt: number;
}

/** Why a brief-store operation refused — closed set. */
export type ConstrainedBriefRefusalReason = 'incomplete-brief' | 'unknown-brief' | 'invalid-input';

export type ConstrainedBriefOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: ConstrainedBriefRefusalReason; detail: string; gaps?: BriefGap[] };

export interface ConstrainedBriefsOptions {
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: () => number;
  /** Dispatch sink: the ONLY path a validated brief leaves through. */
  onDispatch?: (record: ConstrainedBriefRecord) => void;
  /** Injectable id source; default sequential `brief-N`. */
  nextId?: () => string;
}

/** The constrained-brief port the learning runtime consumes. */
export interface ConstrainedBriefs {
  submit(instanceId: string, input: ConstrainedBriefInput): ConstrainedBriefOutcome<ConstrainedBriefRecord>;
  dispatch(briefId: string): ConstrainedBriefOutcome<ConstrainedBriefRecord>;
  getBrief(briefId: string): ConstrainedBriefRecord | null;
  listBriefs(): ConstrainedBriefRecord[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function gap(element: BriefElement, kind: BriefGapKind, detail: string): BriefGap {
  return { element, kind, detail };
}

function missing(element: BriefElement): BriefGap {
  return gap(element, 'missing', `${element} is required before any worker action`);
}

/** Files-allowed paths: relative POSIX, no traversal, no absolute paths. */
function validBriefPath(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_BRIEF_FILE_PATH_CHARS) return false;
  if (value.includes('\\') || value.includes('\0')) return false;
  if (value.startsWith('/')) return false;
  for (const part of value.split('/')) {
    if (part === '' || part === '.' || part === '..') return false;
  }
  return true;
}

function positiveInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

/**
 * Validate a brief field-by-field in canonical order. Pure and
 * deterministic: the same input always yields the same gaps, and an
 * element that is present but malformed is named `invalid`, never
 * silently repaired or quietly dropped. A `complete` verdict is the only
 * dispatchable outcome.
 */
export function validateConstrainedBrief(input: ConstrainedBriefInput | null | undefined): BriefValidation {
  const raw: Record<string, unknown> = isRecord(input) ? input : {};
  const gaps: BriefGap[] = [];

  // goal
  let goal = '';
  if (typeof raw['goal'] !== 'string' || raw['goal'].trim() === '') {
    gaps.push(missing('goal'));
  } else if ((raw['goal'] as string).length > MAX_BRIEF_GOAL_CHARS) {
    gaps.push(gap('goal', 'invalid', `goal exceeds the ${MAX_BRIEF_GOAL_CHARS}-char bound`));
  } else {
    goal = (raw['goal'] as string).trim();
  }

  // filesAllowed
  let filesAllowed: string[] = [];
  if (raw['filesAllowed'] === undefined || raw['filesAllowed'] === null) {
    gaps.push(missing('filesAllowed'));
  } else if (!Array.isArray(raw['filesAllowed']) || raw['filesAllowed'].length === 0) {
    gaps.push(gap('filesAllowed', 'invalid', 'filesAllowed needs at least one file path'));
  } else if (raw['filesAllowed'].length > MAX_BRIEF_FILES) {
    gaps.push(gap('filesAllowed', 'invalid', `filesAllowed exceeds the ${MAX_BRIEF_FILES}-file bound`));
  } else {
    const seen = new Set<string>();
    let valid = true;
    for (const entry of raw['filesAllowed'] as unknown[]) {
      if (!validBriefPath(entry)) {
        gaps.push(gap('filesAllowed', 'invalid', `filesAllowed entry "${String(entry)}" is not a safe relative path`));
        valid = false;
        break;
      }
      if (seen.has(entry)) {
        gaps.push(gap('filesAllowed', 'invalid', `filesAllowed repeats "${entry}"`));
        valid = false;
        break;
      }
      seen.add(entry);
      filesAllowed.push(entry);
    }
    if (!valid) filesAllowed = [];
  }

  // permissions
  let permissions: BriefPermission[] = [];
  if (raw['permissions'] === undefined || raw['permissions'] === null) {
    gaps.push(missing('permissions'));
  } else if (!Array.isArray(raw['permissions']) || raw['permissions'].length === 0) {
    gaps.push(gap('permissions', 'invalid', 'permissions needs at least one requested permission — name none explicitly to teach the gap, or request the least you need'));
  } else {
    let valid = true;
    for (const entry of raw['permissions'] as unknown[]) {
      if (typeof entry !== 'string' || !PERMISSION_SET.has(entry)) {
        gaps.push(gap('permissions', 'unknown', `unknown permission "${String(entry)}"; the closed set is ${BRIEF_PERMISSIONS.join(', ')}`));
        valid = false;
        break;
      }
      if (!permissions.includes(entry as BriefPermission)) permissions.push(entry as BriefPermission);
    }
    if (!valid) permissions = [];
  }

  // spendBound
  let spendBound: BriefSpendBound | null = null;
  if (raw['spendBound'] === undefined || raw['spendBound'] === null) {
    gaps.push(missing('spendBound'));
  } else if (!isRecord(raw['spendBound'])) {
    gaps.push(gap('spendBound', 'invalid', 'spendBound needs an object: { freeOnly, maxCostMinorUnits? }'));
  } else {
    const bound = raw['spendBound'];
    const freeOnly = bound['freeOnly'];
    const cap = bound['maxCostMinorUnits'];
    if (freeOnly === true) {
      spendBound = { freeOnly: true, maxCostMinorUnits: null };
    } else if (freeOnly === false) {
      const capValue = typeof cap === 'number' && Number.isInteger(cap) && cap > 0 ? cap : null;
      if (capValue === null) {
        gaps.push(gap('spendBound', 'invalid', 'a non-free-only spend bound needs a positive maxCostMinorUnits cap — unbounded spend never validates'));
      } else {
        spendBound = { freeOnly: false, maxCostMinorUnits: capValue };
      }
    } else {
      gaps.push(gap('spendBound', 'invalid', 'spendBound.freeOnly must be true or false — unknown fails closed'));
    }
  }

  // acceptanceChecks
  let acceptanceChecks: BriefAcceptanceCheck[] = [];
  if (raw['acceptanceChecks'] === undefined || raw['acceptanceChecks'] === null) {
    gaps.push(missing('acceptanceChecks'));
  } else if (!Array.isArray(raw['acceptanceChecks']) || raw['acceptanceChecks'].length === 0) {
    gaps.push(gap('acceptanceChecks', 'invalid', 'acceptanceChecks needs at least one registered check'));
  } else if (raw['acceptanceChecks'].length > MAX_BRIEF_CHECKS) {
    gaps.push(gap('acceptanceChecks', 'invalid', `acceptanceChecks exceeds the ${MAX_BRIEF_CHECKS}-check bound`));
  } else {
    let valid = true;
    for (const entry of raw['acceptanceChecks'] as unknown[]) {
      if (!isRecord(entry) || typeof entry['check'] !== 'string' || !CHECK_SET.has(entry['check'])) {
        gaps.push(gap('acceptanceChecks', 'unknown', `acceptance check "${String(isRecord(entry) ? entry['check'] : entry)}" is not a registered check; the closed set is ${REGISTERED_CHECKS.join(', ')}`));
        valid = false;
        break;
      }
      const check = {
        check: entry['check'] as MissionCheckId,
        ...(isRecord(entry['params']) ? { params: { ...(entry['params'] as Record<string, unknown>) } } : {}),
      } as BriefAcceptanceCheck;
      acceptanceChecks.push(check);
    }
    if (!valid) acceptanceChecks = [];
  }

  // generationLimits
  let generationLimits: BriefGenerationLimits | null = null;
  if (raw['generationLimits'] === undefined || raw['generationLimits'] === null) {
    gaps.push(missing('generationLimits'));
  } else if (!isRecord(raw['generationLimits'])) {
    gaps.push(gap('generationLimits', 'invalid', 'generationLimits needs { maxIterations, maxOutputChars }'));
  } else {
    const limits = raw['generationLimits'];
    const iterations = positiveInt(limits['maxIterations']);
    const outputChars = positiveInt(limits['maxOutputChars']);
    if (iterations === null || outputChars === null) {
      gaps.push(gap('generationLimits', 'invalid', 'generationLimits needs positive integer maxIterations and maxOutputChars'));
    } else {
      generationLimits = { maxIterations: iterations, maxOutputChars: outputChars };
    }
  }

  // assistanceLevel
  let assistanceLevel: LearningAssistance | null = null;
  if (raw['assistanceLevel'] === undefined || raw['assistanceLevel'] === null) {
    gaps.push(missing('assistanceLevel'));
  } else if (typeof raw['assistanceLevel'] !== 'string' || !ASSISTANCE_SET.has(raw['assistanceLevel'])) {
    gaps.push(gap('assistanceLevel', 'unknown', `unknown assistance level "${String(raw['assistanceLevel'])}"; the closed set is ${LEARNING_ASSISTANCE_MODES.join(', ')}`));
  } else {
    assistanceLevel = raw['assistanceLevel'] as LearningAssistance;
  }

  if (gaps.length > 0 || spendBound === null || generationLimits === null || assistanceLevel === null) {
    // Defensive: a null surface with no named gap still cannot validate.
    if (gaps.length === 0 && spendBound === null) gaps.push(missing('spendBound'));
    if (gaps.length === 0 && generationLimits === null) gaps.push(missing('generationLimits'));
    if (gaps.length === 0 && assistanceLevel === null) gaps.push(missing('assistanceLevel'));
    return { status: 'incomplete', dispatchable: false, gaps };
  }

  return {
    status: 'complete',
    dispatchable: true,
    gaps: [],
    brief: {
      goal,
      filesAllowed,
      permissions,
      spendBound,
      acceptanceChecks,
      generationLimits,
      assistanceLevel,
    },
  };
}

function copyBrief(brief: ConstrainedBrief): ConstrainedBrief {
  return {
    goal: brief.goal,
    filesAllowed: [...brief.filesAllowed],
    permissions: [...brief.permissions],
    spendBound: { ...brief.spendBound },
    acceptanceChecks: brief.acceptanceChecks.map((c) => ({ ...c, ...(c.params ? { params: { ...c.params } } : {}) })),
    generationLimits: { ...brief.generationLimits },
    assistanceLevel: brief.assistanceLevel,
  };
}

function copyRecord(record: ConstrainedBriefRecord): ConstrainedBriefRecord {
  return { ...record, brief: copyBrief(record.brief) };
}

/**
 * Create the constrained-brief port. Only complete briefs are stored;
 * `dispatch` is the single seam that reaches the sink, and it refuses
 * unknown ids without calling anything. A refused brief therefore
 * cannot exist as an exercise and cannot start any worker action.
 */
export function createConstrainedBriefs(options: ConstrainedBriefsOptions = {}): ConstrainedBriefs {
  const now = options.now ?? Date.now;
  let counter = 0;
  const nextId = options.nextId ?? ((): string => `brief-${++counter}`);
  const records = new Map<string, ConstrainedBriefRecord>();

  return {
    submit(instanceId: string, input: ConstrainedBriefInput): ConstrainedBriefOutcome<ConstrainedBriefRecord> {
      if (typeof instanceId !== 'string' || instanceId.trim() === '') {
        return { status: 'refused', reason: 'invalid-input', detail: 'submit needs a non-empty instanceId' };
      }
      if (!isRecord(input)) {
        return {
          status: 'refused',
          reason: 'incomplete-brief',
          detail: 'a brief is required: goal, filesAllowed, permissions, spendBound, acceptanceChecks, generationLimits, assistanceLevel',
          gaps: BRIEF_ELEMENTS.map((element) => missing(element)),
        };
      }
      const validation = validateConstrainedBrief(input);
      if (validation.status !== 'complete') {
        return {
          status: 'refused',
          reason: 'incomplete-brief',
          detail: `brief is incomplete: ${validation.gaps.map((g) => g.element).join(', ')} —{name the gap(s)} and resubmit; nothing was dispatched`,
          gaps: validation.gaps,
        };
      }
      const record: ConstrainedBriefRecord = {
        briefId: nextId(),
        instanceId,
        dispatchable: true,
        brief: copyBrief(validation.brief),
        submittedAt: now(),
      };
      records.set(record.briefId, record);
      return { status: 'ok', value: copyRecord(record) };
    },

    dispatch(briefId: string): ConstrainedBriefOutcome<ConstrainedBriefRecord> {
      const record = typeof briefId === 'string' ? records.get(briefId) : undefined;
      if (!record) {
        return {
          status: 'refused',
          reason: 'unknown-brief',
          detail: `no stored brief "${String(briefId)}" — only validated briefs are stored and dispatchable`,
        };
      }
      try {
        options.onDispatch?.(copyRecord(record));
      } catch {
        // Dispatch sinks are downstream effects; a sink failure surfaces
        // as the record anyway (the brief remains dispatchable). The
        // validation gate has already passed — the sink never decides it.
      }
      return { status: 'ok', value: copyRecord(record) };
    },

    getBrief(briefId: string): ConstrainedBriefRecord | null {
      const record = typeof briefId === 'string' ? records.get(briefId) : undefined;
      return record ? copyRecord(record) : null;
    },

    listBriefs(): ConstrainedBriefRecord[] {
      return [...records.values()].map(copyRecord);
    },
  };
}

