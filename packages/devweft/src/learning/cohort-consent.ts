// Cohort evidence consent + educator assistance defaults + viva
// (learning-collaboration-and-educator tasks 5.1+5.2, DW-026/DW-023/DW-021;
// EDU-16; AC-37; AC-29 base; ADR-013/017/021/026/035; design D7).
//
// Task 5.1 — per-learner consent records (scope, granted/denied, timestamp)
// gate the settled R-P06 local selected redacted export (portfolio-export.ts)
// verbatim: a granted record whose scope covers every selected artefact is
// the only path to a write; denial exports nothing and records its scope;
// absence blocks sharing naming the missing consent. No cohort data leaves
// the machine; summaries are local counts over consented records only.
//
// Task 5.2 — educator assistance defaults are recorded activity policies
// over the settled five levels (assistance.ts). The record shape has no
// sandbox/spend/permission field to widen by mistake: it carries only
// activity id, level, setter, timestamp and a fencesUnchanged marker, so
// setting a default cannot change sandbox, spend or permission settings.
// Viva reuses the settled explain-back rules unchanged (explain-back.ts):
// deterministic checks first, any model step eligible-only (models.eligible()
// via that seam) and labelled generated/proposal-only, stored separately
// from the verbatim learner text; with no eligible model the scripted
// fallback is shown labelled scripted and zero provider calls are made.
//
// Outcomes are values, never throws, mirroring contribution.ts.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { normaliseRelPath } from '../projectfiles/index.ts';
import { ASSISTANCE_LEVELS, type LearningAssistance } from './assistance.ts';
import {
  createExplainBack,
  createMemoryExplainBackStore,
  type ExplainBackDeterministicCheck,
  type ExplainBackGenerate,
  type ExplainBackStore,
} from './explain-back.ts';
import type { Candidate, EligibilityContext } from '../models/index.ts';
import type {
  ExportPortfolioInput,
  PortfolioExporter,
  PortfolioExportOutcome,
} from './portfolio-export.ts';

/** Honest label for the viva scripted fallback (design D7). */
export const VIVA_SCRIPTED_LABEL = 'scripted fallback (no model step)' as const;

/** Scripted viva prompts shown when no model is eligible (labelled scripted). */
export const VIVA_SCRIPTED_PROMPTS = [
  'scripted: Walk through your reasoning step by step — what made this approach the right one?',
  'scripted: Which evidence convinced you, and where is it weakest?',
  'scripted: What would you change if the constraints tightened, and why?',
] as const;

/** Why a cohort operation refused — closed set, stable for callers. */
export type CohortRefusalReason =
  | 'invalid-input'
  | 'consent-absent'
  | 'consent-denied'
  | 'outside-consent-scope'
  | 'unknown-level'
  | 'empty-explanation';

export type CohortOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: CohortRefusalReason; detail: string };

export type ConsentDecision = 'granted' | 'denied';

/** One per-learner consent record (task 5.1): scope, decision, timestamp. */
export interface ConsentRecord {
  learnerId: string;
  /** Artefact ids / repo-relative paths this decision covers. */
  scope: string[];
  decision: ConsentDecision;
  /** Epoch ms from the injected clock. */
  timestamp: number;
}

export interface RecordConsentInput {
  learnerId: string;
  scope: readonly string[];
  decision: ConsentDecision;
}

/**
 * An educator assistance default as a recorded activity policy (task 5.2).
 * Deliberately free of sandbox/spend/permission fields: assistance is not
 * a security role, so a default cannot widen a fence by construction.
 */
export interface EducatorAssistanceDefault {
  activityId: string;
  level: LearningAssistance;
  setBy: string;
  recordedAt: number;
  /** Always true: recording a default never touches sandbox/spend/permission. */
  fencesUnchanged: true;
}

export interface SetAssistanceDefaultInput {
  activityId: string;
  level: LearningAssistance;
  setBy: string;
}

export type VivaMode = 'model-commented' | 'scripted-fallback';

/** The viva preparation result: learner text verbatim, mode, comment, prompts. */
export interface VivaPreparation {
  vivaId: string;
  learnerId: string;
  /** The learner text exactly as submitted (byte-for-byte, never mutated). */
  learnerText: string;
  mode: VivaMode;
  comment: import('./explain-back.ts').ExplainBackComment;
  deterministicChecks: ExplainBackDeterministicCheck[];
  scriptedPrompts: string[];
  label: string;
}

export interface PrepareVivaInput {
  vivaId: string;
  learnerId: string;
  learnerText: string;
  candidates: readonly Candidate[];
  eligibility: EligibilityContext;
  generate?: ExplainBackGenerate;
  deterministicChecks?: readonly ExplainBackDeterministicCheck[];
}

/** Persistence port: memory and JSON-file stores bind the same shape. */
export interface CohortStore {
  saveConsent(record: ConsentRecord): void;
  loadConsent(learnerId: string): ConsentRecord | null;
  listConsents(): ConsentRecord[];
  saveAssistanceDefault(record: EducatorAssistanceDefault): void;
  loadAssistanceDefault(activityId: string): EducatorAssistanceDefault | null;
  saveViva(record: VivaPreparation): void;
  loadViva(vivaId: string): VivaPreparation | null;
}

export interface CohortSummary {
  granted: number;
  denied: number;
  absent: number;
  consentedLearners: string[];
}

export interface CohortConsent {
  recordConsent(input: RecordConsentInput): CohortOutcome<ConsentRecord>;
  currentConsent(learnerId: string): ConsentRecord | null;
  exportCohortEvidence(input: {
    folder: string;
    learnerId: string;
    items: ExportPortfolioInput['items'];
    exporter: PortfolioExporter;
    overrides?: ExportPortfolioInput['overrides'];
  }): CohortOutcome<PortfolioExportOutcome> | PortfolioExportOutcome;
  cohortSummary(learnerIds: readonly string[]): CohortSummary;
  setEducatorAssistanceDefault(input: SetAssistanceDefaultInput): CohortOutcome<EducatorAssistanceDefault>;
  currentAssistanceDefault(activityId: string): EducatorAssistanceDefault | null;
  prepareViva(input: PrepareVivaInput): Promise<CohortOutcome<VivaPreparation>>;
  getViva(vivaId: string): VivaPreparation | null;
}

export interface CohortConsentDeps {
  store: CohortStore;
  now?: () => number;
  /** Explain-back records for viva; defaults to an in-memory store. */
  vivaStore?: ExplainBackStore;
}

function ok<T>(value: T): CohortOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: CohortRefusalReason, detail: string): CohortOutcome<T> {
  return { status: 'refused', reason, detail };
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

const LEVEL_SET: ReadonlySet<string> = new Set<string>(ASSISTANCE_LEVELS);

function copyConsent(r: ConsentRecord): ConsentRecord {
  return { ...r, scope: [...r.scope] };
}

function copyDefault(d: EducatorAssistanceDefault): EducatorAssistanceDefault {
  return { ...d };
}

function copyViva(v: VivaPreparation): VivaPreparation {
  return {
    ...v,
    deterministicChecks: v.deterministicChecks.map((c) => ({ ...c })),
    scriptedPrompts: [...v.scriptedPrompts],
    comment: { ...v.comment },
  };
}

/** In-memory store: deep copies both ways, so records cannot be mutated through returns. */
export function createMemoryCohortStore(): CohortStore {
  const consents = new Map<string, ConsentRecord>();
  const defaults = new Map<string, EducatorAssistanceDefault>();
  const vivas = new Map<string, VivaPreparation>();
  return {
    saveConsent(record) {
      consents.set(record.learnerId, copyConsent(record));
    },
    loadConsent(learnerId) {
      const found = consents.get(learnerId);
      return found ? copyConsent(found) : null;
    },
    listConsents() {
      return [...consents.values()].map(copyConsent);
    },
    saveAssistanceDefault(record) {
      defaults.set(record.activityId, copyDefault(record));
    },
    loadAssistanceDefault(activityId) {
      const found = defaults.get(activityId);
      return found ? copyDefault(found) : null;
    },
    saveViva(record) {
      vivas.set(record.vivaId, copyViva(record));
    },
    loadViva(vivaId) {
      const found = vivas.get(vivaId);
      return found ? copyViva(found) : null;
    },
  };
}

interface CohortFileState {
  consents: ConsentRecord[];
  defaults: EducatorAssistanceDefault[];
  vivas: VivaPreparation[];
}

/** JSON-file store binding the same port (survives restart; corrupt reads empty). */
export function createJsonFileCohortStore(path: string): CohortStore {
  const state: CohortFileState = { consents: [], defaults: [], vivas: [] };
  try {
    if (existsSync(path)) {
      const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<CohortFileState>;
      if (Array.isArray(parsed.consents)) state.consents = parsed.consents as ConsentRecord[];
      if (Array.isArray(parsed.defaults)) state.defaults = parsed.defaults as EducatorAssistanceDefault[];
      if (Array.isArray(parsed.vivas)) state.vivas = parsed.vivas as VivaPreparation[];
    }
  } catch {
    // Corrupt store file: start empty; the next save rewrites it wholesale.
  }

  function flush(): void {
    mkdirSync(dirname(resolve(path)), { recursive: true });
    writeFileSync(path, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  }

  return {
    saveConsent(record) {
      const copy = copyConsent(record);
      const at = state.consents.findIndex((c) => c.learnerId === copy.learnerId);
      if (at >= 0) state.consents[at] = copy;
      else state.consents.push(copy);
      flush();
    },
    loadConsent(learnerId) {
      const found = state.consents.find((c) => c.learnerId === learnerId);
      return found ? copyConsent(found) : null;
    },
    listConsents() {
      return state.consents.map(copyConsent);
    },
    saveAssistanceDefault(record) {
      const copy = copyDefault(record);
      const at = state.defaults.findIndex((d) => d.activityId === copy.activityId);
      if (at >= 0) state.defaults[at] = copy;
      else state.defaults.push(copy);
      flush();
    },
    loadAssistanceDefault(activityId) {
      const found = state.defaults.find((d) => d.activityId === activityId);
      return found ? copyDefault(found) : null;
    },
    saveViva(record) {
      const copy = copyViva(record);
      const at = state.vivas.findIndex((v) => v.vivaId === copy.vivaId);
      if (at >= 0) state.vivas[at] = copy;
      else state.vivas.push(copy);
      flush();
    },
    loadViva(vivaId) {
      const found = state.vivas.find((v) => v.vivaId === vivaId);
      return found ? copyViva(found) : null;
    },
  };
}

/** Create the cohort consent / assistance-default / viva port (design D7). */
export function createCohortConsent(deps: CohortConsentDeps): CohortConsent {
  const now = deps.now ?? Date.now;
  const vivaStore = deps.vivaStore ?? createMemoryExplainBackStore();

  function loadConsentRecord(learnerId: string): ConsentRecord | null {
    if (!nonEmpty(learnerId)) return null;
    try {
      const found = deps.store.loadConsent(learnerId);
      return found ? copyConsent(found) : null;
    } catch {
      return null;
    }
  }

  function normaliseScope(scope: readonly string[]): string[] | null {
    const out: string[] = [];
    for (const entry of scope) {
      const norm = typeof entry === 'string' ? normaliseRelPath(entry) : null;
      if (norm === null) return null;
      if (!out.includes(norm)) out.push(norm);
    }
    return out;
  }

  function recordConsent(input: RecordConsentInput): CohortOutcome<ConsentRecord> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'recordConsent needs a consent record');
    if (!nonEmpty(input.learnerId)) return refused('invalid-input', 'recordConsent needs a non-empty learnerId');
    if (!Array.isArray(input.scope)) return refused('invalid-input', 'recordConsent needs a scope array');
    const scope = normaliseScope(input.scope);
    if (scope === null) {
      return refused('invalid-input', 'recordConsent: every scope entry must be a repo-relative artefact id (no absolute paths or traversal)');
    }
    if (input.decision !== 'granted' && input.decision !== 'denied') {
      return refused('invalid-input', `recordConsent: decision "${String(input.decision)}" must be granted or denied`);
    }
    const record: ConsentRecord = {
      learnerId: input.learnerId.trim(),
      scope,
      decision: input.decision,
      timestamp: now(),
    };
    try {
      deps.store.saveConsent(record);
    } catch (err) {
      return refused('invalid-input', `recordConsent failed: ${errText(err)}`);
    }
    return ok(copyConsent(record));
  }

  function currentConsent(learnerId: string): ConsentRecord | null {
    return loadConsentRecord(learnerId);
  }

  function exportCohortEvidence(input: {
    folder: string;
    learnerId: string;
    items: ExportPortfolioInput['items'];
    exporter: PortfolioExporter;
    overrides?: ExportPortfolioInput['overrides'];
  }): CohortOutcome<PortfolioExportOutcome> | PortfolioExportOutcome {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'exportCohortEvidence needs a learner, items and an exporter');
    if (!nonEmpty(input.learnerId)) return refused('invalid-input', 'exportCohortEvidence needs a non-empty learnerId');
    if (!input.exporter || typeof input.exporter.exportPortfolio !== 'function') {
      return refused('invalid-input', 'exportCohortEvidence needs the settled portfolio exporter');
    }
    if (!Array.isArray(input.items)) return refused('invalid-input', 'exportCohortEvidence needs the selected items as an array');
    // Consent is read at export time (design D7): the current record gates
    // the settled export, and nothing is written before the gate passes.
    const consent = loadConsentRecord(input.learnerId);
    if (!consent) {
      return refused('consent-absent', `exportCohortEvidence: no consent record for learner "${input.learnerId}"; sharing is blocked until consent is recorded`);
    }
    if (consent.decision === 'denied') {
      return refused('consent-denied', `exportCohortEvidence: learner "${consent.learnerId}" denied consent (scope: ${consent.scope.join(', ') || 'none'}); denial exports nothing for that learner and no file is written`);
    }
    const granted = new Set(consent.scope);
    for (const item of input.items) {
      const id = typeof item?.id === 'string' ? normaliseRelPath(item.id) : null;
      if (id === null) return refused('invalid-input', `exportCohortEvidence: artefact id "${String(item?.id)}" is not a bundle-relative path`);
      if (!granted.has(id)) {
        return refused('outside-consent-scope', `exportCohortEvidence: artefact "${id}" is outside the granted consent scope (${[...granted].join(', ') || 'none'}); only artefacts the learner selected and consented to are exported`);
      }
    }
    // The settled R-P06 path, verbatim: local, selected, redacted, no network.
    return input.exporter.exportPortfolio({
      folder: input.folder,
      items: input.items,
      overrides: input.overrides ?? null,
    });
  }

  function cohortSummary(learnerIds: readonly string[]): CohortSummary {
    const summary: CohortSummary = { granted: 0, denied: 0, absent: 0, consentedLearners: [] };
    for (const learnerId of learnerIds ?? []) {
      const record = loadConsentRecord(learnerId);
      if (!record) {
        summary.absent += 1;
      } else if (record.decision === 'granted') {
        summary.granted += 1;
        summary.consentedLearners.push(record.learnerId);
      } else {
        summary.denied += 1;
      }
    }
    return summary;
  }

  function setEducatorAssistanceDefault(input: SetAssistanceDefaultInput): CohortOutcome<EducatorAssistanceDefault> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'setEducatorAssistanceDefault needs an activity policy');
    if (!nonEmpty(input.activityId)) return refused('invalid-input', 'setEducatorAssistanceDefault needs a non-empty activityId');
    if (!nonEmpty(input.setBy)) return refused('invalid-input', 'setEducatorAssistanceDefault needs who set the default (setBy)');
    if (typeof input.level !== 'string' || !LEVEL_SET.has(input.level)) {
      return refused('invalid-input', `setEducatorAssistanceDefault: level "${String(input.level)}" must be one of ${ASSISTANCE_LEVELS.join('/')}`);
    }
    const record: EducatorAssistanceDefault = {
      activityId: input.activityId.trim(),
      level: input.level as LearningAssistance,
      setBy: input.setBy.trim(),
      recordedAt: now(),
      fencesUnchanged: true,
    };
    try {
      deps.store.saveAssistanceDefault(record);
    } catch (err) {
      return refused('invalid-input', `setEducatorAssistanceDefault failed: ${errText(err)}`);
    }
    return ok(copyDefault(record));
  }

  function currentAssistanceDefault(activityId: string): EducatorAssistanceDefault | null {
    if (!nonEmpty(activityId)) return null;
    try {
      const found = deps.store.loadAssistanceDefault(activityId);
      return found ? copyDefault(found) : null;
    } catch {
      return null;
    }
  }

  async function prepareViva(input: PrepareVivaInput): Promise<CohortOutcome<VivaPreparation>> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'prepareViva needs a viva record');
    if (!nonEmpty(input.vivaId)) return refused('invalid-input', 'prepareViva needs a non-empty vivaId');
    if (!nonEmpty(input.learnerId)) return refused('invalid-input', 'prepareViva needs a non-empty learnerId');
    if (typeof input.learnerText !== 'string' || input.learnerText.trim() === '') {
      return refused('empty-explanation', 'prepareViva: an empty explanation cannot pass; describe your reasoning in your own words');
    }
    // Viva reuses the settled explain-back rules unchanged: deterministic
    // checks first, eligible-only labelled comment, learner text verbatim.
    const explainBack = createExplainBack({
      store: vivaStore,
      now,
      generate: input.generate ? (async (call) => input.generate!(call)) : undefined,
    });
    const usedId = `viva:${input.vivaId}`;
    let outcome;
    try {
      outcome = await explainBack.submitExplainBack({
        id: usedId,
        learnerText: input.learnerText,
        candidates: input.candidates ?? [],
        eligibility: input.eligibility,
        deterministicChecks: input.deterministicChecks ?? [],
      });
    } catch (err) {
      return refused('invalid-input', `prepareViva failed: ${errText(err)}`);
    }
    if (outcome.status === 'refused') {
      if (outcome.reason === 'empty-explanation') return refused('empty-explanation', outcome.detail);
      if (outcome.reason === 'duplicate-id') {
        // A re-preparation reuses the stored verbatim record rather than
        // failing: return it unchanged (learner text is immutable).
        const existing = vivaStore.load(usedId);
        if (existing) {
          const prep: VivaPreparation = {
            vivaId: input.vivaId,
            learnerId: input.learnerId.trim(),
            learnerText: existing.learnerText,
            mode: existing.comment.status === 'commented' ? 'model-commented' : 'scripted-fallback',
            comment: { ...existing.comment },
            deterministicChecks: existing.deterministicChecks.map((c) => ({ ...c })),
            scriptedPrompts: [...VIVA_SCRIPTED_PROMPTS],
            label: VIVA_SCRIPTED_LABEL,
          };
          return ok(copyViva(prep));
        }
      }
      return refused('invalid-input', outcome.detail);
    }
    const record = outcome.record;
    const mode: VivaMode = record.comment.status === 'commented' ? 'model-commented' : 'scripted-fallback';
    const prep: VivaPreparation = {
      vivaId: input.vivaId,
      learnerId: input.learnerId.trim(),
      learnerText: record.learnerText,
      mode,
      comment: { ...record.comment },
      deterministicChecks: record.deterministicChecks.map((c) => ({ ...c })),
      scriptedPrompts: [...VIVA_SCRIPTED_PROMPTS],
      label: mode === 'scripted-fallback' ? VIVA_SCRIPTED_LABEL : 'generated comment (proposal only)',
    };
    try {
      deps.store.saveViva(prep);
    } catch (err) {
      return refused('invalid-input', `prepareViva failed: ${errText(err)}`);
    }
    return ok(copyViva(prep));
  }

  function getViva(vivaId: string): VivaPreparation | null {
    if (!nonEmpty(vivaId)) return null;
    try {
      const found = deps.store.loadViva(vivaId);
      return found ? copyViva(found) : null;
    } catch {
      return null;
    }
  }

  return {
    recordConsent,
    currentConsent,
    exportCohortEvidence,
    cohortSummary,
    setEducatorAssistanceDefault,
    currentAssistanceDefault,
    prepareViva,
    getViva,
  };
}

/**
 * Counting fake generate seam is the settled mentor-wiring fake
 * (`createCountingGenerateFake` in mentor-wiring.ts); cohort tests import
 * it there, exactly as explain-back tests do.
 */
