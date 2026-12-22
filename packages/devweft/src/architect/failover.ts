// Architect tier planning and failover: a deterministic plan over the
// architecture config, the listed models and the recorded provider pauses.
// No I/O: the caller passes the clock, the candidate keys and the pauses.
// A limit pause on the primary architect makes the first listed backup take
// the role; the plan records when the primary is due back so the caller can
// note it, and switches back as soon as the clock passes that time.
import { familyForProvider } from './profiles.ts';
import { classifyTaskWeight, pickModelForStep, stepForWeight, tierById } from './tiers.ts';
import type { ArchitectureConfig, ModelStep, TaskSignals, TaskWeight, TierDefinition } from './tiers.ts';

export interface PauseState {
  /** Account provider name, e.g. `anthropic`, or a provider family. */
  provider: string;
  /** Epoch ms when the pause ends. */
  pausedUntil: number;
}

export interface ArchitectureInput {
  /** Epoch-ms clock. */
  now: number;
  /** Model keys (`provider/model`) the scheduler may lease. */
  availableModels: readonly string[];
  /** Recorded limit pauses, from accounts or provider stop detection. */
  pauses?: readonly PauseState[] | undefined;
}

export type TierRole = 'architect-primary' | 'architect-backup' | 'reviewer' | 'worker';

export type TierReason = 'active' | 'backup-active' | 'idle' | 'limit-paused' | 'not-listed';

export interface TierStatus {
  tierId: string;
  label: string;
  provider: string;
  role: TierRole;
  /** Chosen model key, or null when no ladder step is listed. */
  model: string | null;
  step: ModelStep;
  /** True when the model is listed and the provider is not limit-paused. */
  available: boolean;
  pausedUntil: number | null;
  reason: TierReason;
}

export interface ArchitecturePlan {
  now: number;
  weight: TaskWeight;
  step: ModelStep;
  activeArchitect: TierStatus | null;
  /** True when the active architect is a backup, not the primary. */
  onBackup: boolean;
  /** Epoch ms when the primary architect is due back, or null. */
  handbackAt: number | null;
  workers: TierStatus[];
  reviewer: TierStatus | null;
  statuses: TierStatus[];
  /** One-line human note naming the active architect and any hand-back. */
  note: string;
}

function sameProvider(left: string, right: string): boolean {
  const a = left.trim().toLowerCase();
  const b = right.trim().toLowerCase();
  if (a === b) return true;
  const familyA = familyForProvider(a);
  const familyB = familyForProvider(b);
  return familyA !== null && familyA === familyB;
}

function pauseUntil(provider: string, pauses: readonly PauseState[], now: number): number | null {
  let until: number | null = null;
  for (const pause of pauses) {
    if (pause.pausedUntil <= now) continue;
    if (!sameProvider(pause.provider, provider)) continue;
    if (until === null || pause.pausedUntil > until) until = pause.pausedUntil;
  }
  return until;
}

function statusFor(
  config: ArchitectureConfig,
  tier: TierDefinition,
  role: TierRole,
  weight: TaskWeight,
  input: ArchitectureInput,
): TierStatus {
  const step = stepForWeight(config, weight);
  const picked = pickModelForStep(tier, step, input.availableModels);
  const paused = pauseUntil(tier.provider, input.pauses ?? [], input.now);
  const available = picked.reason !== 'not-listed' && paused === null;
  const reason: TierReason = paused !== null
    ? 'limit-paused'
    : picked.reason === 'not-listed'
      ? 'not-listed'
      : 'idle';
  return {
    tierId: tier.id,
    label: tier.label,
    provider: tier.provider,
    role,
    model: picked.model,
    step: picked.step,
    available,
    pausedUntil: paused,
    reason,
  };
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

/**
 * Build the plan for one task weight: the active architect (primary, else the
 * first available backup), its model step, the available workers, the
 * reviewer, the hand-back time and a one-line note. A primary that is
 * limit-paused hands the role to the backup and the work continues; the plan
 * switches back by itself once `now` passes the recorded reset.
 */
export function planArchitecture(
  config: ArchitectureConfig,
  weight: TaskWeight,
  input: ArchitectureInput,
): ArchitecturePlan {
  const step = stepForWeight(config, weight);
  const tierStatus = (id: string, role: TierRole): TierStatus | null => {
    const tier = tierById(config, id);
    return tier === null ? null : statusFor(config, tier, role, weight, input);
  };

  const primaryStatus = tierStatus(config.architect.primary, 'architect-primary');
  const backups = config.architect.backups
    .map((id) => tierStatus(id, 'architect-backup'))
    .filter((status): status is TierStatus => status !== null);

  let activeArchitect: TierStatus | null = null;
  if (primaryStatus?.available === true) {
    primaryStatus.reason = 'active';
    activeArchitect = primaryStatus;
  } else {
    const backup = backups.find((status) => status.available) ?? null;
    if (backup !== null) {
      backup.reason = 'backup-active';
      activeArchitect = backup;
    }
  }

  const workers = config.workers
    .map((id) => tierStatus(id, 'worker'))
    .filter((status): status is TierStatus => status !== null);
  const reviewers = config.reviewers
    .map((id) => tierStatus(id, 'reviewer'))
    .filter((status): status is TierStatus => status !== null);
  const reviewer = reviewers.find((status) => status.available) ?? null;
  if (reviewer !== null) reviewer.reason = 'active';

  const statuses: TierStatus[] = [
    ...(primaryStatus === null ? [] : [primaryStatus]),
    ...backups,
    ...workers,
    ...reviewers,
  ];

  const onBackup = activeArchitect !== null && activeArchitect.role === 'architect-backup';
  const handbackAt = onBackup ? primaryStatus?.pausedUntil ?? null : null;

  let note: string;
  if (activeArchitect === null) {
    const pausedBackups = backups.filter((status) => status.pausedUntil !== null);
    const backupPart = pausedBackups.length > 0
      ? pausedBackups.map((status) => `backup ${status.tierId} is limit-paused until ${iso(status.pausedUntil as number)}`).join(', ')
      : 'no backup model is listed';
    note = primaryStatus !== null && primaryStatus.pausedUntil !== null
      ? `No architect is available: ${config.architect.primary} is limit-paused until ${iso(primaryStatus.pausedUntil)} and ${backupPart}. Work waits; nothing is lost.`
      : 'No architect model is listed. Add the ladder model keys to allowedRunners or edit architecture.json.';
  } else if (onBackup) {
    const until = handbackAt === null ? 'an unknown time' : iso(handbackAt);
    note =
      `Architect moved to backup ${activeArchitect.tierId} on ${activeArchitect.model} because ` +
      `${config.architect.primary} is limit-paused until ${until}. Work continues on the backup; ` +
      `DevWeft hands architecture back to ${config.architect.primary} automatically at ${until}.`;
  } else {
    const idleBackups = backups.filter((status) => status.available).map((status) => status.tierId);
    note =
      `Architect ${activeArchitect.tierId} on ${activeArchitect.model} (${step} step for a ${weight} task). ` +
      (idleBackups.length > 0
        ? `Backup ${idleBackups.join(', ')} is ready.`
        : backups.length > 0 ? `Backup ${backups.map((status) => status.tierId).join(', ')} is not available now.` : 'No backup model is listed.');
  }

  return {
    now: input.now,
    weight,
    step,
    activeArchitect,
    onBackup,
    handbackAt,
    workers,
    reviewer,
    statuses,
    note,
  };
}

/** The launch decision for one architecture or review task. */
export interface ArchitectChoice {
  weight: TaskWeight;
  step: ModelStep;
  tierId: string;
  /** The listed model key the task runs on. */
  model: string;
  onBackup: boolean;
  /** Epoch ms when the primary architect is due back, or null. */
  handbackAt: number | null;
}

/**
 * Choose the model for one architecture or review task: the task weight picks
 * the ladder step, and the active architect (primary, or a backup while the
 * primary is limit-paused) supplies the tier. Returns null when no architect
 * model is listed; the caller then refuses the launch instead of inventing a
 * model. Pure: the caller passes the clock, the listed keys and the pauses.
 */
export function chooseArchitectModel(
  config: ArchitectureConfig,
  signals: TaskSignals,
  input: ArchitectureInput,
): ArchitectChoice | null {
  const { weight } = classifyTaskWeight(signals);
  const plan = planArchitecture(config, weight, input);
  const active = plan.activeArchitect;
  if (active === null || active.model === null) return null;
  return {
    weight,
    step: plan.step,
    tierId: active.tierId,
    model: active.model,
    onBackup: plan.onBackup,
    handbackAt: plan.handbackAt,
  };
}
