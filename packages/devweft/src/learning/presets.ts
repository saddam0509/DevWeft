// Learn/Build/Engineer presets and assistance levels as presentation only
// (DW-026; ADR-029; learning-paths design D6, task 3.1). The presets are
// suggested UX presets, not permission roles or capability tiers: they
// change only what is shown — labels and aid visibility — never permissions,
// budgets, sandbox level, checks or model eligibility. An existing project
// that has never been configured gets `null` (no forced mission or preset,
// QA-01); switching presets mid-project never touches mission progress or
// artefacts (QA-15). `autonomous` is deliberately not an assistance level.
//
// Persistence is an injected seam (`PresetPersistence`): the in-memory
// adapter serves tests and short-lived hosts, the JSON-file adapter gives
// durable per-project storage today. A Store-backed adapter can be added
// later behind the same seam without changing callers.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** The three experience presets (brief §1.1), closed set in display order. */
export const LEARNING_PRESETS = ['learn', 'build', 'engineer'] as const;

export type LearningPreset = (typeof LEARNING_PRESETS)[number];

/** Assistance levels offered in missions (design D6). No `autonomous`. */
export const LEARNING_ASSISTANCE_LEVELS = ['guided', 'collaborative', 'professional'] as const;

export type LearningAssistanceLevel = (typeof LEARNING_ASSISTANCE_LEVELS)[number];

/** One project's preset choice, as stored. `forcedMission` is always the
 *  literal `false`: a preset never forces a mission (QA-01). */
export interface StoredLearningPreset {
  preset: LearningPreset;
  assistanceLevel: LearningAssistanceLevel;
  forcedMission: false;
}

/** The presentation derived from a preset choice: labels and visibility
 *  flags only. There is no permission, budget, sandbox, check or
 *  eligibility field to widen by mistake. */
export interface LearningPresentation {
  preset: LearningPreset;
  assistanceLevel: LearningAssistanceLevel;
  label: string;
  showHints: boolean;
  showExplanations: boolean;
  showChecklist: boolean;
  showStructureView: boolean;
  showMissionGuidance: boolean;
}

/** Persistence seam for preset choices: one value per project id. */
export interface PresetPersistence {
  read(projectId: string): StoredLearningPreset | null;
  write(projectId: string, value: StoredLearningPreset): void;
}

/** The presets port callers consume (pure: no I/O beyond the seam). */
export interface LearningPresets {
  /** The stored choice for a project, or `null` when never configured. */
  get(projectId: string): StoredLearningPreset | null;
  /** Set the preset, optionally overriding the assistance level. Throws on
   *  an unknown preset or level — values are refused, never coerced. */
  setPreset(projectId: string, preset: LearningPreset, assistanceLevel?: LearningAssistanceLevel): StoredLearningPreset;
  /** Change only the assistance level of an existing choice. Refuses when
   *  no preset is configured yet (there is nothing to adjust). */
  setAssistanceLevel(projectId: string, assistanceLevel: LearningAssistanceLevel): StoredLearningPreset;
  /** Derive the presentation for a stored choice (pure function). */
  presentationOf(choice: StoredLearningPreset): LearningPresentation;
}

const PRESET_LABELS: Record<LearningPreset, string> = {
  learn: 'Learn',
  build: 'Build',
  engineer: 'Engineer',
};

/** Each preset's default assistance level (design D6 pairing). */
const DEFAULT_ASSISTANCE: Record<LearningPreset, LearningAssistanceLevel> = {
  learn: 'guided',
  build: 'collaborative',
  engineer: 'professional',
};

interface Visibility {
  showHints: boolean;
  showExplanations: boolean;
  showChecklist: boolean;
  showStructureView: boolean;
  showMissionGuidance: boolean;
}

/** Visibility per assistance level. `professional` hides the aids that
 *  would otherwise slow an experienced user; it gates nothing — every aid
 *  remains available on demand through the learning port. */
const VISIBILITY: Record<LearningAssistanceLevel, Visibility> = {
  guided: {
    showHints: true,
    showExplanations: true,
    showChecklist: true,
    showStructureView: true,
    showMissionGuidance: true,
  },
  collaborative: {
    showHints: true,
    showExplanations: true,
    showChecklist: true,
    showStructureView: true,
    showMissionGuidance: true,
  },
  professional: {
    showHints: false,
    showExplanations: true,
    showChecklist: false,
    showStructureView: false,
    showMissionGuidance: false,
  },
};

function isPreset(value: unknown): value is LearningPreset {
  return typeof value === 'string' && (LEARNING_PRESETS as readonly string[]).includes(value);
}

function isAssistanceLevel(value: unknown): value is LearningAssistanceLevel {
  return typeof value === 'string' && (LEARNING_ASSISTANCE_LEVELS as readonly string[]).includes(value);
}

function requireProjectId(projectId: unknown): string {
  if (typeof projectId !== 'string' || projectId.trim() === '') {
    throw new Error('preset choice needs a project id');
  }
  return projectId;
}

function presentationOf(choice: StoredLearningPreset): LearningPresentation {
  const visibility = VISIBILITY[choice.assistanceLevel];
  return {
    preset: choice.preset,
    assistanceLevel: choice.assistanceLevel,
    label: PRESET_LABELS[choice.preset],
    ...visibility,
  };
}

/** Build the presets port over an injected persistence seam. */
export function createLearningPresets(persistence: PresetPersistence): LearningPresets {
  return {
    get(projectId: string): StoredLearningPreset | null {
      if (typeof projectId !== 'string' || projectId.trim() === '') return null;
      return persistence.read(projectId);
    },

    setPreset(projectId: string, preset: LearningPreset, assistanceLevel?: LearningAssistanceLevel): StoredLearningPreset {
      const id = requireProjectId(projectId);
      if (!isPreset(preset)) throw new Error(`unknown preset "${String(preset)}"`);
      const level = assistanceLevel === undefined ? DEFAULT_ASSISTANCE[preset] : assistanceLevel;
      if (!isAssistanceLevel(level)) throw new Error(`unknown assistance level "${String(level)}"`);
      const choice: StoredLearningPreset = { preset, assistanceLevel: level, forcedMission: false };
      persistence.write(id, choice);
      return { ...choice };
    },

    setAssistanceLevel(projectId: string, assistanceLevel: LearningAssistanceLevel): StoredLearningPreset {
      const id = requireProjectId(projectId);
      if (!isAssistanceLevel(assistanceLevel)) throw new Error(`unknown assistance level "${String(assistanceLevel)}"`);
      const existing = persistence.read(id);
      if (existing === null) throw new Error(`no preset configured for project "${id}"`);
      const choice: StoredLearningPreset = { ...existing, assistanceLevel, forcedMission: false };
      persistence.write(id, choice);
      return { ...choice };
    },

    presentationOf,
  };
}

/** In-memory persistence: tests and short-lived hosts. */
export function createMemoryPresetPersistence(): PresetPersistence {
  const values = new Map<string, StoredLearningPreset>();
  return {
    read(projectId: string): StoredLearningPreset | null {
      const found = values.get(projectId);
      return found ? { ...found } : null;
    },
    write(projectId: string, value: StoredLearningPreset): void {
      values.set(projectId, { ...value });
    },
  };
}

/** JSON-file persistence: one file holding `{ [projectId]: choice }`.
 *  Deterministic output (sorted keys), written on every set. Unknown or
 *  malformed entries read as `null` — never coerced into a preset. */
export function createJsonFilePresetPersistence(filePath: string): PresetPersistence {
  const readAll = (): Record<string, StoredLearningPreset> => {
    let raw: string;
    try {
      raw = readFileSync(filePath, 'utf8');
    } catch {
      return {};
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {};
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, StoredLearningPreset> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (value === null || typeof value !== 'object') continue;
      const candidate = value as { preset?: unknown; assistanceLevel?: unknown };
      if (isPreset(candidate.preset) && isAssistanceLevel(candidate.assistanceLevel)) {
        out[key] = { preset: candidate.preset, assistanceLevel: candidate.assistanceLevel, forcedMission: false };
      }
    }
    return out;
  };

  return {
    read(projectId: string): StoredLearningPreset | null {
      const found = readAll()[projectId];
      return found ? { ...found } : null;
    },
    write(projectId: string, value: StoredLearningPreset): void {
      const all = readAll();
      all[projectId] = { ...value };
      const sorted: Record<string, StoredLearningPreset> = {};
      for (const key of Object.keys(all).sort()) sorted[key] = all[key] as StoredLearningPreset;
      mkdirSync(dirname(filePath), { recursive: true });
      writeFileSync(filePath, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8');
    },
  };
}
