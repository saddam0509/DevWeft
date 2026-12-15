// Virtual company playbook packs (learning-career-and-specialist tasks
// 2.1+2.2, DW-026/DW-025/DW-022; EDU-04, EDU-20; AC-25; ADR-013/022/026/041;
// design D2): an authored `simulation`-kind playbook of seeded persona/event
// sequences — ticket, sprint, stand-up, estimate, QA defect, client change,
// PR-style review, retrospective, release — replayed deterministically
// through the settled instance/evidence seams (`instances.ts`), over the
// learner's own branch.
//
// In-simulation fences (task 2.2): change/defect events are authored persona
// records that land only at safe checkpoints (verified checkpoint evidence on
// the instance) and only in authored order; the module performs no network,
// repository, release or client action of any kind, and an optional project
// sentinel fingerprint is hash-asserted unchanged around every landing.
// Every record and export carries the simulated-experience label; an export
// naming a real employer or credential refuses (the label cannot be dropped,
// AC-25). Events are deterministic authored data: the seed selects authored
// variants, and replaying the seeded sequence reproduces the landed order.
//
// Composition, never restatement: instance pinning, attempts and evidence
// derivation stay with `instances.ts`/`createLearningInstances` (migration
// 22 Store rows); pack-kind admission stays with the R-Q01 envelope
// (`simulation` kind, `packs/manifest.ts`). Outcomes are values mirroring
// `instances.ts`; `startPlaybook`/`landEvent` never throw.
import { createHash } from 'node:crypto';
import type { Store } from '../store/index.ts';
import {
  createLearningInstances,
  type LearningInstanceOutcome,
  type LearningInstances,
} from './instances.ts';

/**
 * Standing label on every virtual-company record and export (design D2):
 * simulated experience, never employment or accreditation (AC-25).
 */
export const SIMULATED_EXPERIENCE_LABEL =
  'simulated experience (virtual company) — not employment or accreditation' as const;

/** The closed authored event vocabulary of a playbook (design D2). */
export const SIMULATION_EVENT_KINDS = [
  'ticket-arrived',
  'sprint-planned',
  'stand-up',
  'estimate-recorded',
  'defect-filed',
  'change-requested',
  'review-completed',
  'retro-held',
  'release-recorded',
] as const;

export type SimulationEventKind = (typeof SIMULATION_EVENT_KINDS)[number];

/** Event kinds fenced behind a safe checkpoint (task 2.2): they may only land
 *  once the named checkpoint primitive carries verified evidence, and a
 *  playbook authoring one without its checkpoint refuses at validation. */
export const CHECKPOINT_FENCED_EVENT_KINDS: readonly SimulationEventKind[] = [
  'defect-filed',
  'change-requested',
] as const;

const EVENT_KIND_SET: ReadonlySet<string> = new Set(SIMULATION_EVENT_KINDS);

/** One authored playbook event: a persona record, never a real action. */
export interface SimulationEvent {
  /** Authored event id, unique within the playbook. */
  id: string;
  kind: SimulationEventKind;
  /** Authored persona id from the playbook roster; events stay persona records. */
  personaId?: string;
  /** Authored one-line summary shown on the playbook surface. */
  summary: string;
  /** Authored variants the seed deterministically selects among (e.g. estimates). */
  options?: readonly string[];
  /** Safe checkpoint the event is fenced behind (required for fenced kinds). */
  requiresCheckpointId?: string;
}

/** One authored persona: scripted dialogue only, never an acting agent (D2). */
export interface SimulationPersona {
  id: string;
  role: string;
}

/** An authored virtual-company playbook (`simulation` pack kind, design D2). */
export interface VirtualCompanyPlaybook {
  playbookId: string;
  title: string;
  packId: string;
  /** Seed selecting authored variants; the same seed replays identically. */
  seed: string;
  personas: readonly SimulationPersona[];
  /** Safe-checkpoint primitive ids events may fence behind. */
  checkpoints: readonly string[];
  events: readonly SimulationEvent[];
}

/** One event of the seeded replay sequence. */
export interface SeededPlaybookEvent {
  eventId: string;
  kind: SimulationEventKind;
  personaId: string | null;
  /** The seeded payload: the authored variant, or the event summary. */
  payload: string;
  requiresCheckpointId: string | null;
  simulated: true;
  label: typeof SIMULATED_EXPERIENCE_LABEL;
}

/** Why a virtual-company operation refused — closed set, stable for callers. */
export type VirtualCompanyRefusalReason =
  | 'invalid-input'
  | 'invalid-playbook'
  | 'no-instance'
  | 'unknown-event'
  | 'unknown-primitive'
  | 'duplicate-event'
  | 'invalid-transition'
  | 'outside-safe-checkpoint'
  | 'real-employer-export'
  | 'project-touched';

/** Outcome of a virtual-company operation: a value, or a refusal. */
export type VirtualCompanyOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: VirtualCompanyRefusalReason; detail: string };

/** Options for starting a playbook instance (the settled instance pin fields). */
export interface StartPlaybookInput {
  playbook: VirtualCompanyPlaybook;
  instanceId: string;
  packVersion: string;
  packDigest: string;
  lockRef: string;
  locale: string;
  goals: readonly string[];
  assistanceMode: 'full-guidance' | 'practice-with-hints' | 'challenge' | 'independent' | 'professional-collaboration';
  projectRef: string;
  branchRef?: string | null;
  rubricVersion: string;
}

/** A landed event record: labelled simulated; the real project untouched. */
export interface LandedSimulationEvent {
  eventId: string;
  kind: SimulationEventKind;
  personaId: string | null;
  payload: string;
  simulated: true;
  label: typeof SIMULATED_EXPERIENCE_LABEL;
  /** True when no project sentinel was supplied or its fingerprint is unchanged. */
  projectUntouched: boolean;
}

/** An exported simulation record; the simulated label is invariant (AC-25). */
export interface SimulatedExport {
  instanceId: string;
  landedEventIds: string[];
  simulated: true;
  label: typeof SIMULATED_EXPERIENCE_LABEL;
}

/** Replay comparison: the seeded sequence against the recorded landings. */
export interface PlaybookReplay {
  sequence: SeededPlaybookEvent[];
  recordedEventIds: string[];
  matchesRecorded: boolean;
}

/** Optional hash sentinel over the learner's real project (task 2.2 fence). */
export interface ProjectSentinel {
  /** Fingerprint of the watched project tree; compared before/after landing. */
  fingerprint(): string;
}

/** The virtual-company port over one Store. */
export interface VirtualCompany {
  startPlaybook(input: StartPlaybookInput): VirtualCompanyOutcome<{ instanceId: string; primitives: string[] }>;
  verifyCheckpoint(input: { instanceId: string; primitiveId: string; evidenceRef: string }): VirtualCompanyOutcome<{ instanceId: string; primitiveId: string }>;
  landEvent(input: { instanceId: string; playbook: VirtualCompanyPlaybook; eventId: string }): VirtualCompanyOutcome<LandedSimulationEvent>;
  getRecordedEvents(input: { instanceId: string }): VirtualCompanyOutcome<string[]>;
  replayRecorded(input: {
    instanceId: string;
    playbook: VirtualCompanyPlaybook;
    seed?: string;
    /** Test seam: compare against an override record instead of the instance's. */
    recordedOverride?: readonly string[];
  }): VirtualCompanyOutcome<PlaybookReplay>;
  exportSimulatedRecord(input: {
    instanceId: string;
    employerName?: string;
    credentialName?: string;
  }): VirtualCompanyOutcome<SimulatedExport>;
}

const DETAIL_MAX = 2000;
const MAX_PLAYBOOK_EVENTS = 200;

function ok<T>(value: T): VirtualCompanyOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: VirtualCompanyRefusalReason, detail: string): VirtualCompanyOutcome<T> {
  return { status: 'refused', reason, detail };
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/** The instance-primitive id under which an event's evidence lands. */
function eventPrimitiveId(eventId: string): string {
  return `ev:${eventId}`;
}

/** Deterministic variant index for one (seed, event) pair. */
function seededIndex(seed: string, eventId: string, count: number): number {
  const digest = createHash('sha256').update(`${seed}\n${eventId}`).digest();
  return digest.readUInt32BE(0) % count;
}

/**
 * The seeded replay sequence of a playbook (task 2.1): authored order is
 * preserved; the seed deterministically selects each event's authored variant.
 * Pure — same playbook + seed always yields the same sequence.
 */
export function seededPlaybookSequence(
  playbook: VirtualCompanyPlaybook,
  seed: string,
): SeededPlaybookEvent[] {
  return playbook.events.map((event) => {
    const options = event.options ?? [];
    const chosen = options.length > 0 ? options[seededIndex(seed, event.id, options.length)] : undefined;
    const payload: string = chosen ?? event.summary;
    return {
      eventId: event.id,
      kind: event.kind,
      personaId: event.personaId ?? null,
      payload,
      requiresCheckpointId: event.requiresCheckpointId ?? null,
      simulated: true as const,
      label: SIMULATED_EXPERIENCE_LABEL,
    };
  });
}

/**
 * Validate an authored playbook fail-closed (tasks 2.1/2.2): closed event
 * kinds, known personas, unique ids, and every checkpoint-fenced kind
 * (defect/change) authoring the safe checkpoint it lands behind.
 */
export function validateVirtualCompanyPlaybook(
  playbook: unknown,
): VirtualCompanyOutcome<true> {
  const bad = (detail: string) => refused<true>('invalid-playbook', detail);
  if (!playbook || typeof playbook !== 'object') return bad('playbook must be an object');
  const pb = playbook as VirtualCompanyPlaybook;
  for (const field of ['playbookId', 'title', 'packId', 'seed'] as const) {
    if (!nonEmpty(pb[field])) return bad(`playbook needs a non-empty ${field}`);
  }
  if (!Array.isArray(pb.personas) || pb.personas.length === 0) {
    return bad('playbook needs at least one authored persona');
  }
  const personaIds = new Set<string>();
  for (const persona of pb.personas) {
    if (!persona || !nonEmpty(persona.id) || !nonEmpty(persona.role)) {
      return bad('each persona needs a non-empty id and role');
    }
    if (personaIds.has(persona.id)) return bad(`duplicate persona "${persona.id}"`);
    personaIds.add(persona.id);
  }
  if (!Array.isArray(pb.checkpoints) || pb.checkpoints.length === 0) {
    return bad('playbook needs at least one safe checkpoint');
  }
  const checkpointIds = new Set<string>();
  for (const id of pb.checkpoints) {
    if (!nonEmpty(id)) return bad('checkpoint ids must be non-empty strings');
    if (checkpointIds.has(id)) return bad(`duplicate checkpoint "${id}"`);
    checkpointIds.add(id);
  }
  if (!Array.isArray(pb.events) || pb.events.length === 0 || pb.events.length > MAX_PLAYBOOK_EVENTS) {
    return bad(`playbook needs between 1 and ${MAX_PLAYBOOK_EVENTS} authored events`);
  }
  const eventIds = new Set<string>();
  for (const event of pb.events) {
    if (!event || !nonEmpty(event.id)) return bad('each event needs a non-empty id');
    if (eventIds.has(event.id)) return bad(`duplicate event "${event.id}"`);
    eventIds.add(event.id);
    if (typeof event.kind !== 'string' || !EVENT_KIND_SET.has(event.kind)) {
      return bad(`event "${event.id}" has unknown kind "${String(event.kind)}" (closed set: ${SIMULATION_EVENT_KINDS.join(', ')})`);
    }
    if (event.personaId !== undefined && event.personaId !== null && !personaIds.has(event.personaId)) {
      return bad(`event "${event.id}" names unknown persona "${String(event.personaId)}"`);
    }
    if (!nonEmpty(event.summary)) return bad(`event "${event.id}" needs a non-empty summary`);
    if (event.options !== undefined) {
      if (!Array.isArray(event.options) || event.options.length === 0 || event.options.some((o: unknown) => !nonEmpty(o))) {
        return bad(`event "${event.id}" options must be non-empty strings`);
      }
    }
    if (event.requiresCheckpointId !== undefined && event.requiresCheckpointId !== null
      && !checkpointIds.has(event.requiresCheckpointId)) {
      return bad(`event "${event.id}" fences behind unknown checkpoint "${String(event.requiresCheckpointId)}"`);
    }
    if (CHECKPOINT_FENCED_EVENT_KINDS.includes(event.kind) && !nonEmpty(event.requiresCheckpointId)) {
      return bad(`event "${event.id}" is a ${event.kind} and must author its safe checkpoint (requiresCheckpointId); fenced events land only at safe checkpoints`);
    }
  }
  return ok(true as const);
}

/** Create the virtual-company port over one durable store (ADR-017). */
export function createVirtualCompany(
  store: Store,
  options?: { projectSentinel?: ProjectSentinel },
): VirtualCompany {
  const instances: LearningInstances = createLearningInstances(store);
  const sentinel = options?.projectSentinel;

  function mapInstanceRefusal<T>(outcome: LearningInstanceOutcome<T>): VirtualCompanyOutcome<T> {
    if (outcome.status === 'ok') return ok(outcome.value);
    const reason: VirtualCompanyRefusalReason =
      outcome.reason === 'no-instance' ? 'no-instance'
      : outcome.reason === 'unknown-primitive' ? 'unknown-primitive'
      : outcome.reason === 'invalid-transition' ? 'invalid-transition'
      : 'invalid-input';
    return refused(reason, outcome.detail);
  }

  function recordedEventIds(instanceId: string): string[] | null {
    const snapshotOutcome = instances.getInstance(instanceId);
    if (snapshotOutcome.status !== 'ok') return null;
    const snapshot = snapshotOutcome.value;
    const primById = new Map(snapshot.primitives.map((p) => [p.primitiveId, p] as const));
    const verified = new Set(snapshot.evidence.filter((e) => e.verified).map((e) => e.primitiveId));
    // Authored order is the pin position — replay order is read off the pin,
    // never off row-insertion accident.
    return [...snapshot.primitives]
      .sort((a, b) => a.position - b.position)
      .map((p) => p.primitiveId)
      .filter((id) => id.startsWith('ev:') && verified.has(id))
      .map((id) => id.slice('ev:'.length))
      .filter((id) => primById.has(eventPrimitiveId(id)));
  }

  function startPlaybook(input: StartPlaybookInput): VirtualCompanyOutcome<{ instanceId: string; primitives: string[] }> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'startPlaybook needs an input object');
    const valid = validateVirtualCompanyPlaybook(input.playbook);
    if (valid.status !== 'ok') return valid;
    const pb = input.playbook;
    const requiredPrimitives = [
      ...pb.checkpoints.map((id) => ({ id, kind: 'checkpoint', required: true, checkpoint: true })),
      ...pb.events.map((event) => ({ id: eventPrimitiveId(event.id), kind: 'event', required: true })),
    ];
    const created = instances.createInstance({
      instanceId: input.instanceId,
      packId: pb.packId,
      packVersion: input.packVersion,
      packDigest: input.packDigest,
      lockRef: input.lockRef,
      locale: input.locale,
      goals: [...input.goals],
      assistanceMode: input.assistanceMode,
      projectRef: input.projectRef,
      branchRef: input.branchRef ?? null,
      rubricVersion: input.rubricVersion,
      requiredPrimitives,
      checkpointPrimitiveIds: [...pb.checkpoints],
    });
    if (created.status !== 'ok') return mapInstanceRefusal(created);
    return ok({
      instanceId: created.value.instance.instanceId,
      primitives: created.value.primitives.map((p) => p.primitiveId),
    });
  }

  function verifyCheckpoint(input: { instanceId: string; primitiveId: string; evidenceRef: string }): VirtualCompanyOutcome<{ instanceId: string; primitiveId: string }> {
    if (!input || !nonEmpty(input.instanceId) || !nonEmpty(input.primitiveId) || !nonEmpty(input.evidenceRef)) {
      return refused('invalid-input', 'verifyCheckpoint needs instance id, checkpoint primitive id and a learner-branch evidence ref');
    }
    const verified = instances.recordPrimitiveVerification({
      instanceId: input.instanceId,
      primitiveId: input.primitiveId,
      verified: true,
      evidenceRefs: [truncate(input.evidenceRef)],
      detail: 'safe checkpoint verified on the learner branch (simulated)',
    });
    if (verified.status !== 'ok') return mapInstanceRefusal(verified);
    return ok({ instanceId: input.instanceId, primitiveId: input.primitiveId });
  }

  function landEvent(input: { instanceId: string; playbook: VirtualCompanyPlaybook; eventId: string }): VirtualCompanyOutcome<LandedSimulationEvent> {
    if (!input || !nonEmpty(input.instanceId) || !nonEmpty(input.eventId)) {
      return refused('invalid-input', 'landEvent needs an instance id and an event id');
    }
    const valid = validateVirtualCompanyPlaybook(input.playbook);
    if (valid.status !== 'ok') return valid;
    const pb = input.playbook;
    const event = pb.events.find((e) => e.id === input.eventId);
    if (!event) return refused('unknown-event', `event "${input.eventId}" is not in playbook "${pb.playbookId}"`);

    const snapshotOutcome = instances.getInstance(input.instanceId);
    if (snapshotOutcome.status !== 'ok') return mapInstanceRefusal(snapshotOutcome);
    const snapshot = snapshotOutcome.value;
    const recorded = recordedEventIds(input.instanceId) ?? [];
    // Duplicates refuse, recording nothing (deterministic replay integrity).
    if (recorded.includes(event.id)) {
      return refused('duplicate-event', truncate(`event "${event.id}" already landed in instance "${input.instanceId}"; refusing a duplicate simulation record`));
    }
    // Authored order only: the playbook is the clock (design D2).
    const expected = pb.events.map((e) => e.id).find((id) => !recorded.includes(id));
    if (expected !== event.id) {
      return refused('invalid-transition', truncate(`event "${event.id}" cannot land before "${expected ?? 'end of playbook'}"; authored order is the simulation clock`));
    }
    // The fence (task 2.2): a fenced event lands only once its safe
    // checkpoint carries verified evidence — and it lands as an authored
    // persona record, never as a real client/repository/release action.
    if (event.requiresCheckpointId) {
      const checkpointEvidence = snapshot.evidence.find((e) => e.primitiveId === event.requiresCheckpointId);
      if (!checkpointEvidence?.verified) {
        return refused('outside-safe-checkpoint', truncate(`event "${event.id}" (${event.kind}) is fenced behind safe checkpoint "${event.requiresCheckpointId}", which carries no verified evidence in instance "${input.instanceId}"; nothing was recorded`));
      }
    }

    const fingerprintBefore = sentinel ? sentinel.fingerprint() : null;
    const sequence = seededPlaybookSequence(pb, pb.seed);
    const seeded: SeededPlaybookEvent = sequence.find((s) => s.eventId === event.id) ?? sequence[0]!;
    const landed = instances.recordPrimitiveVerification({
      instanceId: input.instanceId,
      primitiveId: eventPrimitiveId(event.id),
      verified: true,
      evidenceRefs: [`simulated-event:${event.id}`],
      detail: `${SIMULATED_EXPERIENCE_LABEL}: ${truncate(seeded.payload)}`,
    });
    if (landed.status !== 'ok') return mapInstanceRefusal(landed);

    // Hash-assert the learner's real project around the landing (task 2.2):
    // a simulation that changed it would have breached the fence.
    let projectUntouched = true;
    if (sentinel && fingerprintBefore !== null) {
      projectUntouched = sentinel.fingerprint() === fingerprintBefore;
      if (!projectUntouched) {
        return refused('project-touched', truncate(`project fingerprint changed while landing simulated event "${event.id}"; the fence was breached`));
      }
    }
    return ok({
      eventId: event.id,
      kind: event.kind,
      personaId: event.personaId ?? null,
      payload: seeded.payload,
      simulated: true,
      label: SIMULATED_EXPERIENCE_LABEL,
      projectUntouched,
    });
  }

  function getRecordedEvents(input: { instanceId: string }): VirtualCompanyOutcome<string[]> {
    if (!input || !nonEmpty(input.instanceId)) return refused('invalid-input', 'getRecordedEvents needs an instance id');
    const snapshotOutcome = instances.getInstance(input.instanceId);
    if (snapshotOutcome.status !== 'ok') return mapInstanceRefusal(snapshotOutcome);
    return ok(recordedEventIds(input.instanceId) ?? []);
  }

  function replayRecorded(input: {
    instanceId: string;
    playbook: VirtualCompanyPlaybook;
    seed?: string;
    recordedOverride?: readonly string[];
  }): VirtualCompanyOutcome<PlaybookReplay> {
    if (!input || !nonEmpty(input.instanceId)) return refused('invalid-input', 'replayRecorded needs an instance id');
    const valid = validateVirtualCompanyPlaybook(input.playbook);
    if (valid.status !== 'ok') return valid;
    const sequence = seededPlaybookSequence(input.playbook, input.seed ?? input.playbook.seed);
    let recorded: string[];
    if (input.recordedOverride) {
      recorded = [...input.recordedOverride];
    } else {
      const snapshotOutcome = instances.getInstance(input.instanceId);
      if (snapshotOutcome.status !== 'ok') return mapInstanceRefusal(snapshotOutcome);
      recorded = recordedEventIds(input.instanceId) ?? [];
    }
    const prefix = sequence.slice(0, recorded.length).map((e) => e.eventId);
    const matchesRecorded = recorded.length <= sequence.length
      && recorded.every((id, i) => id === prefix[i]);
    return ok({ sequence, recordedEventIds: recorded, matchesRecorded });
  }

  function exportSimulatedRecord(input: {
    instanceId: string;
    employerName?: string;
    credentialName?: string;
  }): VirtualCompanyOutcome<SimulatedExport> {
    if (!input || !nonEmpty(input.instanceId)) return refused('invalid-input', 'exportSimulatedRecord needs an instance id');
    // The simulated label cannot be dropped (AC-25): naming a real employer
    // or credential at export refuses rather than relabelling the record.
    if (nonEmpty(input.employerName) || nonEmpty(input.credentialName)) {
      const named = nonEmpty(input.employerName) ? `employer "${truncate(input.employerName)}"` : `credential "${truncate(input.credentialName ?? '')}"`;
      return refused('real-employer-export', truncate(`export naming a real ${named} refuses: virtual-company experience exports only as labelled simulated experience, never as employment or accreditation`));
    }
    const snapshotOutcome = instances.getInstance(input.instanceId);
    if (snapshotOutcome.status !== 'ok') return mapInstanceRefusal(snapshotOutcome);
    return ok({
      instanceId: input.instanceId,
      landedEventIds: recordedEventIds(input.instanceId) ?? [],
      simulated: true,
      label: SIMULATED_EXPERIENCE_LABEL,
    });
  }

  return { startPlaybook, verifyCheckpoint, landEvent, getRecordedEvents, replayRecorded, exportSimulatedRecord };
}
