// Pre-built agent architecture: which profile takes the architect role, which
// one is its backup, which free/open profiles do the work, and which model
// step each task weight uses. Pure and deterministic; no I/O and no network.
// A user's model choice names a ladder, not a single model: easy work uses the
// light step, heavy work the deep step, so Opus is not spent on a typo.
export type TaskWeight = 'trivial' | 'small' | 'standard' | 'heavy' | 'critical';

/** How deep in a profile's model ladder a task should run. */
export type ModelStep = 'light' | 'standard' | 'deep';

/** Ordered from lightest to heaviest; useful for comparisons and reports. */
export const WEIGHT_ORDER: readonly TaskWeight[] = ['trivial', 'small', 'standard', 'heavy', 'critical'];

export interface TaskSignals {
  objective?: string | null | undefined;
  acceptanceCriteria?: string | null | undefined;
  selectedSkills?: readonly string[] | null | undefined;
  dependencies?: readonly string[] | null | undefined;
  attempt?: number | null | undefined;
  labels?: readonly string[] | null | undefined;
}

export interface TaskWeightVerdict {
  weight: TaskWeight;
  score: number;
  /** Plain reasons for the score, in the order they were applied. */
  reasons: string[];
}

const TRIVIAL_WORDS = ['typo', 'rename', 'comment', 'docs', 'format', 'whitespace', 'bump', 'link', 'label', 'copy'];
const HEAVY_WORDS = [
  'refactor', 'migration', 'schema', 'security', 'auth', 'race', 'concurrency',
  'architecture', 'parser', 'database', 'redesign', 'multi-file', 'protocol',
  'performance', 'compatibility', 'release',
];
const CRITICAL_LABELS = ['critical', 'security', 'breaking', 'p0'];

function words(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9-]+/).filter((word) => word.length > 0);
}

function countMatches(text: string, list: readonly string[]): number {
  const set = new Set(words(text));
  return list.filter((word) => set.has(word)).length;
}

/**
 * Classify a task's weight from its stored description. The score is a simple
 * sum of explainable signals, never a model call:
 *  - short objective −1, long objective +2, long acceptance criteria +1 each
 *  - trivial words −2 (each, at most two)
 *  - heavy words +2 (each, at most three)
 *  - selected skills +1, three or more dependencies +1, a retry +1
 *  - a critical label +4, a trivial label −4
 */
export function classifyTaskWeight(signals: TaskSignals): TaskWeightVerdict {
  const objective = (signals.objective ?? '').trim();
  const acceptance = (signals.acceptanceCriteria ?? '').trim();
  const labels = (signals.labels ?? []).join(' ');
  const reasons: string[] = [];
  let score = 0;

  const objectiveLength = objective.length;
  if (objectiveLength === 0) {
    reasons.push('no objective');
  } else if (objectiveLength < 60) {
    score -= 1;
    reasons.push('short objective (−1)');
  } else if (objectiveLength > 600) {
    score += 2;
    reasons.push('long objective (+2)');
  }

  const trivialHits = Math.min(2, countMatches(objective, TRIVIAL_WORDS));
  if (trivialHits > 0) {
    score -= 2 * trivialHits;
    reasons.push(`${trivialHits} trivial keyword(s) (−${2 * trivialHits})`);
  }
  const heavyHits = Math.min(3, countMatches(`${objective} ${acceptance}`, HEAVY_WORDS));
  if (heavyHits > 0) {
    score += 2 * heavyHits;
    reasons.push(`${heavyHits} heavy keyword(s) (+${2 * heavyHits})`);
  }

  const criteriaLines = acceptance.split('\n').filter((line) => /^\s*[-*]\s+/.test(line)).length;
  if (criteriaLines > 8) {
    score += 2;
    reasons.push('more than 8 acceptance lines (+2)');
  } else if (criteriaLines > 4) {
    score += 1;
    reasons.push('more than 4 acceptance lines (+1)');
  }

  if ((signals.selectedSkills?.length ?? 0) > 0) {
    score += 1;
    reasons.push('selected skills (+1)');
  }
  if ((signals.dependencies?.length ?? 0) >= 3) {
    score += 1;
    reasons.push('three or more dependencies (+1)');
  }
  if ((signals.attempt ?? 1) > 1) {
    score += 1;
    reasons.push('retry (+1)');
  }

  const labelWords = new Set(words(labels));
  if (CRITICAL_LABELS.some((label) => labelWords.has(label))) {
    score += 4;
    reasons.push('critical label (+4)');
  }
  if (labelWords.has('trivial') || labelWords.has('docs-only')) {
    score -= 4;
    reasons.push('trivial label (−4)');
  }

  let weight: TaskWeight;
  if (score <= -3) weight = 'trivial';
  else if (score <= 0) weight = 'small';
  else if (score <= 3) weight = 'standard';
  else if (score <= 6) weight = 'heavy';
  else weight = 'critical';
  return { weight, score, reasons };
}

export interface ModelLadder {
  /** Full `provider/model` key for the lightest step. */
  light: string;
  /** Full `provider/model` key for routine work. */
  standard: string;
  /** Full `provider/model` key for the hardest work. */
  deep: string;
}

export interface TierDefinition {
  /** Stable id used by the architect/worker lists, e.g. `claude-code`. */
  id: string;
  /** Provider name as it appears in candidates and accounts, e.g. `anthropic`. */
  provider: string;
  /** Human-readable name, e.g. `Claude Code`. */
  label: string;
  ladder: ModelLadder;
}

export interface ArchitectureConfig {
  version: 1;
  tiers: TierDefinition[];
  architect: {
    primary: string;
    /** Ordered backups. The first available backup takes over. */
    backups: string[];
  };
  /** Free or open profiles that do the routine work. */
  workers: string[];
  reviewers: string[];
  /** Which ladder step each task weight uses. */
  weights: Record<TaskWeight, ModelStep>;
}

export const DEFAULT_WEIGHTS: Record<TaskWeight, ModelStep> = {
  trivial: 'light',
  small: 'light',
  standard: 'standard',
  heavy: 'deep',
  critical: 'deep',
};

/**
 * The shipped starting point: Claude is the architect, Codex is its backup,
 * the free OpenCode route does the work. The model keys are placeholders from
 * the providers' current names; a key that is not listed is never chosen, so
 * the owner can edit `architecture.json` without a schema change.
 */
export function defaultArchitecture(): ArchitectureConfig {
  return {
    version: 1,
    tiers: [
      {
        id: 'claude-code',
        provider: 'anthropic',
        label: 'Claude Code',
        ladder: {
          light: 'anthropic/claude-haiku-4-5',
          standard: 'anthropic/claude-sonnet-4-5',
          deep: 'anthropic/claude-opus-4-5',
        },
      },
      {
        id: 'codex',
        provider: 'openai',
        label: 'Codex',
        ladder: {
          light: 'openai/gpt-5.5-mini',
          standard: 'openai/gpt-5.5',
          deep: 'openai/gpt-5.5-codex',
        },
      },
      {
        id: 'opencode-free',
        // ORC-08: the real free route id is OmniRoute's, as `recipe apply
        // omniroute-gateway` writes it into allowedRunners.
        provider: 'omniroute',
        label: 'OpenCode (free route)',
        ladder: {
          light: 'omniroute/coding-free-fallback',
          standard: 'omniroute/coding-free-fallback',
          deep: 'omniroute/coding-free-fallback',
        },
      },
    ],
    architect: { primary: 'claude-code', backups: ['codex'] },
    workers: ['opencode-free'],
    reviewers: ['claude-code', 'codex'],
    weights: { ...DEFAULT_WEIGHTS },
  };
}

function isModelKey(value: string): boolean {
  const slash = value.indexOf('/');
  return slash > 0 && slash < value.length - 1 && !/\s/.test(value);
}

/** Every issue with a candidate config; an empty list means valid. */
export function validateArchitecture(value: unknown): string[] {
  const issues: string[] = [];
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return ['architecture config must be an object'];
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!['version', 'tiers', 'architect', 'workers', 'reviewers', 'weights'].includes(key)) {
      issues.push(`unknown key "${key}" in architecture config`);
    }
  }
  if (obj.version !== 1) issues.push('architecture config version must be 1');

  const tiers = obj.tiers;
  const ids = new Set<string>();
  if (!Array.isArray(tiers) || tiers.length === 0) {
    issues.push('architecture tiers must be a non-empty array');
  } else {
    tiers.forEach((raw, i) => {
      const at = `tiers[${i}]`;
      if (typeof raw !== 'object' || raw === null) {
        issues.push(`${at} must be an object`);
        return;
      }
      const tier = raw as Record<string, unknown>;
      if (typeof tier.id !== 'string' || tier.id.trim() === '') issues.push(`${at}.id is required`);
      else if (ids.has(tier.id)) issues.push(`duplicate tier id "${tier.id}"`);
      else ids.add(tier.id);
      if (typeof tier.provider !== 'string' || tier.provider.trim() === '') issues.push(`${at}.provider is required`);
      if (typeof tier.label !== 'string' || tier.label.trim() === '') issues.push(`${at}.label is required`);
      const ladder = tier.ladder;
      if (typeof ladder !== 'object' || ladder === null) {
        issues.push(`${at}.ladder must be an object`);
        return;
      }
      for (const step of ['light', 'standard', 'deep'] as const) {
        const model = (ladder as Record<string, unknown>)[step];
        if (typeof model !== 'string' || !isModelKey(model)) {
          issues.push(`${at}.ladder.${step} must be a provider/model key`);
        }
      }
    });
  }

  const architect = obj.architect;
  if (typeof architect !== 'object' || architect === null) {
    issues.push('architecture architect must be an object');
  } else {
    const a = architect as Record<string, unknown>;
    if (typeof a.primary !== 'string' || !ids.has(a.primary)) issues.push('architect.primary must name a tier');
    if (!Array.isArray(a.backups)) issues.push('architect.backups must be an array');
    else {
      a.backups.forEach((id, i) => {
        if (typeof id !== 'string' || !ids.has(id)) issues.push(`architect.backups[${i}] must name a tier`);
        else if (id === a.primary) issues.push(`architect.backups[${i}] repeats the primary tier`);
      });
    }
  }
  for (const list of ['workers', 'reviewers'] as const) {
    const value = obj[list];
    if (!Array.isArray(value)) {
      issues.push(`architecture ${list} must be an array`);
      continue;
    }
    value.forEach((id, i) => {
      if (typeof id !== 'string' || !ids.has(id)) issues.push(`${list}[${i}] must name a tier`);
    });
  }
  const weights = obj.weights;
  if (typeof weights !== 'object' || weights === null) {
    issues.push('architecture weights must be an object');
  } else {
    for (const weight of WEIGHT_ORDER) {
      const step = (weights as Record<string, unknown>)[weight];
      if (step !== 'light' && step !== 'standard' && step !== 'deep') {
        issues.push(`weights.${weight} must be light, standard or deep`);
      }
    }
  }
  return issues;
}

/** Narrow an unknown value to a usable config; invalid input yields the default. */
export function coerceArchitecture(value: unknown): ArchitectureConfig {
  if (validateArchitecture(value).length > 0) return defaultArchitecture();
  const config = value as ArchitectureConfig;
  return {
    version: 1,
    tiers: config.tiers.map((tier) => ({ ...tier, ladder: { ...tier.ladder } })),
    architect: { primary: config.architect.primary, backups: [...config.architect.backups] },
    workers: [...config.workers],
    reviewers: [...config.reviewers],
    weights: { ...config.weights },
  };
}

export function tierById(config: ArchitectureConfig, id: string): TierDefinition | null {
  return config.tiers.find((tier) => tier.id === id) ?? null;
}

/** The ladder step a task of this weight uses. */
export function stepForWeight(config: ArchitectureConfig, weight: TaskWeight): ModelStep {
  return config.weights[weight] ?? 'standard';
}

/**
 * Pick the model for a step from the profile's ladder. When the exact step is
 * not listed, the nearest listed step is used (deep→standard→light,
 * light→standard→deep). When the ladder lists nothing available, no model is
 * chosen: `not-listed` is returned and the caller fails over.
 */
export function pickModelForStep(
  tier: TierDefinition,
  step: ModelStep,
  availableModels: readonly string[],
): { model: string | null; step: ModelStep; reason: 'listed' | 'nearest-step' | 'not-listed' } {
  const order: ModelStep[] = step === 'deep'
    ? ['deep', 'standard', 'light']
    : step === 'light'
      ? ['light', 'standard', 'deep']
      : ['standard', 'deep', 'light'];
  const listed = new Set(availableModels);
  for (const candidate of order) {
    const model = tier.ladder[candidate];
    if (listed.has(model)) return { model, step: candidate, reason: candidate === step ? 'listed' : 'nearest-step' };
  }
  return { model: tier.ladder[step], step, reason: 'not-listed' };
}
