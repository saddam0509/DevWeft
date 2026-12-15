// Debug/Failure lab surface presentation
// (learning-debug-and-failure-labs task 5.2, DW-026; EDU-05/EDU-08;
// AC-19/AC-24/AC-26; ADR-041; design D6): the one canonical surface
// view-model both surfaces consume — the Web UI Learn area and the TUI
// mission view, inside the existing Learn/mission seams (no new surface
// or route family). This module fetches nothing, steps nothing and
// calls no model: it derives presentation from a settled lab record
// (debug-lab `DebugLabRecord` / failure-academy `FaultRecord` shapes),
// so viewing advances nothing (AC-24/AC-26 task 5.1 precedent).
//
// Honest labelling (design D6): seeded/simulated labels come from the
// provenance values only — the standing DEBUG_LAB_LABEL /
// FAILURE_ACADEMY_LABEL constants — never from a record's self-declared
// label text. Snapshot reset state and recovery state ride in the same
// view: reset restores only the lab snapshot copy (real project, other
// instances, shared evidence untouched), and recovery is verified only
// on recorded verification evidence — a claimed recovery reads
// "Not verified". State is always in words, never colour alone; every
// stop is keyboard-reachable; reduced motion collapses animation to
// instant. Mirrors the playground surface precedent
// (`playground-surface.ts`): settled focus order, text alternative per
// stop, motion 0 under reduced motion.
import { DEBUG_LAB_LABEL, DEBUG_LAB_STEPS } from './debug-lab.ts';
import type { DebugLabRecord, DebugLabStep } from './debug-lab.ts';
import { FAILURE_ACADEMY_LABEL } from './failure-academy.ts';
import type { FaultRecord } from './failure-academy.ts';

/** Standing label carried by every debug-lab surface (provenance only). */
export { DEBUG_LAB_LABEL };
/** Standing label carried by every failure-lab surface (provenance only). */
export { FAILURE_ACADEMY_LABEL };

/** The structural record shape the debug surface reads (a DebugLabRecord). */
export type DebugLabSurfaceRecord = DebugLabRecord;

/** The structural record shape the failure surface reads (a FaultRecord). */
export type FailureLabSurfaceRecord = FaultRecord;

/** Word labels for the closed debug-lab step set; unknown values verbatim. */
const DEBUG_STEP_LABELS: Record<string, string> = {
  seeded: 'Seeded',
  investigating: 'Investigating',
  reproduced: 'Reproduced',
  isolated: 'Isolated',
  fixed: 'Fixed',
  'regression-verified': 'Regression verified',
};

export function debugLabStepLabel(step: string): string {
  return DEBUG_STEP_LABELS[step] ?? step;
}

/** Word labels for the closed fault-lab status set; unknown values verbatim. */
const FAULT_STATUS_LABELS: Record<string, string> = {
  seeded: 'Seeded — fault not yet injected',
  injected: 'Fault injected — recovery still to run',
  recovered: 'Recovered — verification still to run',
  verified: 'Verified',
};

export function faultLabStatusLabel(status: string): string {
  return FAULT_STATUS_LABELS[status] ?? status;
}

/** One keyboard stop on a debug-lab surface (a step of the evidence order). */
export interface DebugSurfaceStep {
  stepId: string;
  label: string;
  textEquivalent: string;
  keyboardReachable: true;
  stateLabel: string;
}

/** One keyboard stop on a failure-lab surface; `stopId` mirrors `stepId`. */
export interface FailureSurfaceStop extends DebugSurfaceStep {
  stopId: string;
}

/** Snapshot-reset offer state: always lab-scoped, named in words. */
export interface LabResetView {
  available: true;
  label: string;
  scope: string;
}

/** Recovery state: verified only on recorded verification evidence. */
export interface LabRecoveryView {
  verified: boolean;
  label: string;
  missingEvidence: string[];
}

const RESET_VIEW: LabResetView = {
  available: true,
  label: 'Reset lab snapshot',
  scope:
    'Reset restores the lab copy only — the lab snapshot copy is restored; the real project, other instances and shared evidence are untouched',
};

/** The canonical debug-lab surface view-model (task 5.2). */
export interface DebugLabSurfaceView {
  instanceId: string;
  defectId: string;
  /** Standing provenance label — never the record's self-declared text. */
  label: typeof DEBUG_LAB_LABEL;
  seededLabel: string;
  reducedMotion: boolean;
  motionDurationMs: number;
  focusOrder: string[];
  steps: DebugSurfaceStep[];
  currentStepId: string;
  /** Current step in words (never colour alone). */
  stateLabel: string;
  reset: LabResetView;
  recovery: LabRecoveryView;
  announce: string;
  announceStepId: string;
}

/** The canonical failure-lab surface view-model (task 5.2). */
export interface FailureLabSurfaceView {
  instanceId: string;
  family: string;
  label: typeof FAILURE_ACADEMY_LABEL;
  simulatedLabel: string;
  reducedMotion: boolean;
  motionDurationMs: number;
  focusOrder: string[];
  stops: FailureSurfaceStop[];
  currentStatusId: string;
  stateLabel: string;
  reset: LabResetView;
  recovery: LabRecoveryView;
  announce: string;
  announceStepId: string;
}

function cleanText(v: unknown): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 400) : '';
}

/**
 * Build the debug-lab surface view over a settled lab record: the
 * seeded-defect label from provenance, every evidence-order step a
 * keyboard stop with its text equivalent, the current step in words,
 * snapshot-reset scope, and recovery state (verified only on the
 * failed-before/passed-after record). Pure: mutates nothing.
 */
export function debugLabSurfaceView(
  record: DebugLabSurfaceRecord,
  options: { reducedMotion?: boolean | undefined },
): DebugLabSurfaceView {
  const reducedMotion = options?.reducedMotion === true;
  const instanceId = cleanText(record?.instanceId) || 'instance';
  const defectId = cleanText(record?.defectId) || 'defect';
  const snapshot = cleanText(record?.snapshotSha256) || 'unknown';
  const currentStep = (DEBUG_LAB_STEPS as readonly string[]).includes(record?.step)
    ? record.step
    : String(record?.step ?? 'seeded');
  const currentIdx = Math.max(0, DEBUG_LAB_STEPS.indexOf(currentStep as DebugLabStep));
  const verified = record?.verified === true;
  const missingEvidence = verified ? [] : [...(record?.missingEvidence ?? [])];
  const steps: DebugSurfaceStep[] = DEBUG_LAB_STEPS.map((step, i) => {
    const label = debugLabStepLabel(step);
    const isCurrent = step === currentStep;
    const done = i < currentIdx;
    const stateLabel = isCurrent
      ? `${label} (current)`
      : done
        ? `${label} (recorded)`
        : `${label} (not yet recorded)`;
    return {
      stepId: `step:${step}`,
      label,
      textEquivalent: `Debug Lab step ${label}: ${stepLine(step, record)}`,
      keyboardReachable: true,
      stateLabel,
    };
  });
  const seededLabel =
    `${DEBUG_LAB_LABEL} — defect "${defectId}" in a disposable lab copy; ` +
    `snapshot ${snapshot} is the reset point (clean Essential state, nothing fetched)`;
  const rootCause = cleanText(record?.isolatedRootCause);
  const announceParts = [
    `Debug Lab ${instanceId} currently at step:${currentStep} (${debugLabStepLabel(currentStep)}). ${DEBUG_LAB_LABEL}.`,
    rootCause !== '' ? `root cause isolated: ${rootCause}.` : 'Root cause not yet isolated.',
    verified
      ? 'Regression verified: the test failed on the seeded code and passed after the fix.'
      : `Not verified — missing evidence: ${missingEvidence.join(', ') || 'verification'}.`,
    RESET_VIEW.scope + '.',
  ];
  const recovery: LabRecoveryView = {
    verified,
    label: verified
      ? 'Verified — regression test failed on the seeded code and passed after the fix'
      : 'Not verified — a fix alone never verifies; the failed-before/passed-after regression order decides',
    missingEvidence,
  };
  return Object.freeze({
    instanceId,
    defectId,
    label: DEBUG_LAB_LABEL,
    seededLabel,
    reducedMotion,
    motionDurationMs: reducedMotion ? 0 : 240,
    focusOrder: Object.freeze(steps.map((s) => s.stepId)) as string[],
    steps: Object.freeze(steps) as DebugSurfaceStep[],
    currentStepId: `step:${currentStep}`,
    stateLabel: debugLabStepLabel(currentStep),
    reset: RESET_VIEW,
    recovery,
    announce: announceParts.join(' '),
    announceStepId: `step:${currentStep}`,
  });
}

function stepLine(step: DebugLabStep, record: DebugLabSurfaceRecord): string {
  switch (step) {
    case 'seeded':
      return `the defect "${cleanText(record?.defectId)}" is seeded in the disposable lab copy (snapshot ${cleanText(record?.snapshotSha256) || 'unknown'}), labelled ${DEBUG_LAB_LABEL}`;
    case 'investigating':
      return 'the learner examines the lab logs and records what was found';
    case 'reproduced':
      return record?.regression?.failedBefore
        ? `the failure reproduced: regression test "${record.regression.testId}" recorded failed on the seeded code`
        : 'the failure is reproduced against the seeded code';
    case 'isolated':
      return record?.isolatedRootCause
        ? `the learner stated the root cause: ${cleanText(record.isolatedRootCause)}`
        : 'the learner states the isolated root cause in the lab copy';
    case 'fixed':
      return 'the fix is applied in the disposable lab copy only; the real project is untouched';
    case 'regression-verified':
      return record?.regression?.passedAfter
        ? `regression test "${record.regression.testId}" recorded passed after the fix — failure-before, pass-after completes the lab`
        : 'the regression test passes after the fix (a pass first seen only after the fix never completes the lab alone)';
  }
}

/** Settled focus order for a debug-lab surface (one stop per step). */
export function debugLabSurfaceFocusOrder(record: DebugLabSurfaceRecord): string[] {
  return debugLabSurfaceView(record, {}).focusOrder;
}

/**
 * Build the failure-lab surface view over a settled fault record: the
 * simulated-fault label from provenance, the seeded → injected →
 * recovered → verified stops as keyboard stops, reset scope, and
 * recovery state (verified only on recorded verification — a claim is
 * shown as not verified). Pure: mutates nothing.
 */
export function failureLabSurfaceView(
  record: FailureLabSurfaceRecord,
  options: { reducedMotion?: boolean | undefined },
): FailureLabSurfaceView {
  const reducedMotion = options?.reducedMotion === true;
  const instanceId = cleanText(record?.instanceId) || 'instance';
  const family = cleanText(record?.family) || 'fault';
  const snapshot = cleanText(record?.snapshotSha256) || 'unknown';
  const statuses = ['seeded', 'injected', 'recovered', 'verified'] as const;
  const currentStatus = (statuses as readonly string[]).includes(record?.status)
    ? record.status
    : String(record?.status ?? 'seeded');
  const currentIdx = Math.max(0, statuses.indexOf(currentStatus as (typeof statuses)[number]));
  const verified = record?.verified === true && record?.status === 'verified';
  const missingEvidence = verified ? [] : [...(record?.missingEvidence ?? [])];
  const stops: FailureSurfaceStop[] = statuses.map((status, i) => {
    const label = faultLabStatusLabel(status);
    const isCurrent = status === currentStatus;
    const done = i < currentIdx;
    const stopId = `status:${status}`;
    return {
      stopId,
      stepId: stopId,
      label,
      textEquivalent: `Failure Academy ${label}: ${statusLine(status, record)}`,
      keyboardReachable: true,
      stateLabel: isCurrent ? `${label} (current)` : done ? `${label} (recorded)` : `${label} (not yet reached)`,
    };
  });
  const simulatedLabel =
    `${FAILURE_ACADEMY_LABEL} — family "${family}" in a disposable lab copy; ` +
    `snapshot ${snapshot} is the reset point; no real data, vault, backups or providers are touched`;
  const recovery: LabRecoveryView = {
    verified,
    label: verified
      ? `Verified recovery (${record.recovery?.kind ?? 'recorded'}) — ${cleanText(record.recovery?.check) || 'verification recorded'}`
      : 'Not verified — a claimed recovery never verifies; the per-family verification check decides',
    missingEvidence,
  };
  const leakNote = record?.leak
    ? ` Leak at ${cleanText(record.leak.file)}:${record.leak.line} (pattern ${cleanText(String(record.leak.patternKind))}); the value is never shown.`
    : '';
  const announce = [
    `Failure Academy ${instanceId} (${family}) currently at status:${currentStatus} (${faultLabStatusLabel(currentStatus)}). ${FAILURE_ACADEMY_LABEL}.`,
    verified
      ? `Recovery verified (${record.recovery?.kind ?? 'recorded'}): ${cleanText(record.recovery?.check)}.`
      : `Not verified — missing evidence: ${missingEvidence.join(', ') || 'recovery verification'}.`,
    RESET_VIEW.scope + '.',
    leakNote,
  ].join(' ');
  return Object.freeze({
    instanceId,
    family,
    label: FAILURE_ACADEMY_LABEL,
    simulatedLabel,
    reducedMotion,
    motionDurationMs: reducedMotion ? 0 : 240,
    focusOrder: Object.freeze(stops.map((s) => s.stopId)) as string[],
    stops: Object.freeze(stops) as FailureSurfaceStop[],
    currentStatusId: `status:${currentStatus}`,
    stateLabel: faultLabStatusLabel(currentStatus),
    reset: RESET_VIEW,
    recovery,
    announce: announce.trim(),
    announceStepId: `status:${currentStatus}`,
  });
}

function statusLine(status: string, record: FailureLabSurfaceRecord): string {
  const family = cleanText(record?.family) || 'fault';
  switch (status) {
    case 'seeded':
      return `the "${family}" lab is seeded in the disposable copy, labelled ${FAILURE_ACADEMY_LABEL}; nothing is injected yet`;
    case 'injected':
      return 'the labelled fault was injected into the disposable lab copy only, at a safe checkpoint';
    case 'recovered':
      return 'recovery was performed in the lab copy; verification has not yet run — a claim never substitutes for it';
    case 'verified':
      return record?.recovery
        ? `recovery verified (${record.recovery.kind}): ${cleanText(record.recovery.check)}`
        : 'recovery verified by the per-family check against the pinned snapshot';
    default:
      return `status ${status} as recorded`;
  }
}

/** Settled focus order for a failure-lab surface. */
export function failureLabSurfaceFocusOrder(record: FailureLabSurfaceRecord): string[] {
  return failureLabSurfaceView(record, {}).focusOrder;
}

/**
 * Non-TTY / TUI plain lines for the debug-lab surface (task 5.2): the
 * same seeded label, step text equivalents, state in words, reset scope
 * and recovery state the Web surface announces. No ANSI escapes.
 */
export function debugLabPlainLines(
  record: DebugLabSurfaceRecord,
  options: { reducedMotion?: boolean | undefined },
): string[] {
  const view = debugLabSurfaceView(record, options ?? {});
  const out: string[] = [
    `▸ debug lab ${view.instanceId} (${view.defectId}) — ${view.seededLabel}`,
  ];
  for (const step of view.steps) {
    const marker = step.stepId === view.currentStepId ? '▸' : '·';
    out.push(`${marker} ${step.stepId}: ${step.textEquivalent} [${step.stateLabel}]`);
  }
  out.push(`state: ${view.stateLabel}`);
  out.push(`reset: ${view.reset.label} — ${view.reset.scope}`);
  out.push(
    `recovery: ${view.recovery.label}` +
      (view.recovery.missingEvidence.length > 0
        ? ` — missing: ${view.recovery.missingEvidence.join(', ')}`
        : ''),
  );
  return out;
}

/**
 * Non-TTY / TUI plain lines for the failure-lab surface (task 5.2):
 * same simulated label, status text equivalents, state in words, reset
 * scope and recovery state. No ANSI escapes; leak values never shown.
 */
export function failureLabPlainLines(
  record: FailureLabSurfaceRecord,
  options: { reducedMotion?: boolean | undefined },
): string[] {
  const view = failureLabSurfaceView(record, options ?? {});
  const out: string[] = [
    `▸ failure lab ${view.instanceId} (${view.family}) — ${view.simulatedLabel}`,
  ];
  for (const stop of view.stops) {
    const marker = stop.stopId === view.currentStatusId ? '▸' : '·';
    out.push(`${marker} ${stop.stopId}: ${stop.textEquivalent} [${stop.stateLabel}]`);
  }
  out.push(`state: ${view.stateLabel}`);
  out.push(`reset: ${view.reset.label} — ${view.reset.scope}`);
  out.push(
    `recovery: ${view.recovery.label}` +
      (view.recovery.missingEvidence.length > 0
        ? ` — missing: ${view.recovery.missingEvidence.join(', ')}`
        : ''),
  );
  return out;
}
