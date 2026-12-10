// Skill intake decisions (ADR-024, DW-012/DW-022/DW-023; M3-04): final risk
// classification across ALL findings (built-in + external scanners), the
// blocked/review/approved policy, per-digest owner override, medium human
// review, low one-click approval, and never-labelled-safe verdict wording.
// Approvals and overrides are local-only: every mutating function calls
// `requireHumanPrincipal` on the admitted principal before any write, so a
// remote, agent, or architect principal can never approve or override.
// Other modules import only `index.ts`; Node built-ins only; no network.
import type { Store, StoredSkillFinding, StoredSkillIntake, StoredSkillScanRun } from '../store/index.ts';
import { requireHumanPrincipal } from '../accounts/index.ts';
import type { Principal } from '../api/index.ts';
import { SkillsError } from './types.ts';
import type { SkillFindingSeverity } from './types.ts';

/** Intake status while a medium/low decision awaits a human (M3-04). */
export const SKILL_STATUS_REVIEW = 'review';
/** Intake status for a high-risk skill with no digest override (M3-04). */
export const SKILL_STATUS_BLOCKED = 'blocked';
/** Intake status once an approval/override covers the current digest. */
export const SKILL_STATUS_APPROVED = 'approved';

const SEVERITY_RANK: Record<SkillFindingSeverity, number> = { low: 0, medium: 1, high: 2 };

export interface ClassifiableFinding {
  severity: SkillFindingSeverity;
}

/**
 * Final risk classification (DW-022): high when any high finding exists,
 * otherwise medium when any medium exists, otherwise low — over every
 * finding from every scanner (built-in local severity codes are data too).
 */
export function classifyRisk(findings: readonly ClassifiableFinding[]): SkillFindingSeverity {
  let worst: SkillFindingSeverity = 'low';
  for (const finding of findings) {
    if (SEVERITY_RANK[finding.severity] > SEVERITY_RANK[worst]) worst = finding.severity;
    if (worst === 'high') break;
  }
  return worst;
}

/** The decision state of one intake after classification. */
export interface IntakeDecision {
  intakeId: string;
  /** Final risk across all findings (built-in + external). */
  risk: SkillFindingSeverity;
  /** Status now stored on the intake. */
  status: string;
  /** Tree digest the decision was taken against (`null` before inspection). */
  treeDigest: string | null;
  /** Known licence identifier, or `null` when unknown (never treated as known). */
  licence: string | null;
  findings: StoredSkillFinding[];
  scanRuns: StoredSkillScanRun[];
  /** Approval/override rows covering the current digest. */
  approvalsForDigest: number;
  /** Scanner names whose latest recorded run is incomplete. */
  incompleteScanners: string[];
}

function latestIncompleteScanners(runs: readonly StoredSkillScanRun[]): string[] {
  const latest = new Map<string, StoredSkillScanRun>();
  for (const run of runs) latest.set(run.scanner, run);
  return [...latest.values()].filter((r) => !r.completed).map((r) => r.scanner);
}

function requireIntake(store: Store, intakeId: string, op: string): StoredSkillIntake {
  const intake = store.getSkillIntake(intakeId);
  if (intake === null) throw new SkillsError(`${op}: unknown intake ${intakeId}`);
  return intake;
}

/**
 * Kind isolation (M7-02 security correction): plugin intakes share the
 * skill intake tables (`kind = 'plugin'`), so the skill-facing operations
 * refuse plugin rows — a plugin approved through the skill path would
 * bypass the plugin full-network acknowledgement. Refusal carries code
 * `WRONG_INTAKE_KIND` and writes no state.
 */
export function requireSkillIntakeKind(intake: StoredSkillIntake, op: string): StoredSkillIntake {
  if (intake.kind !== 'skill') {
    const err = new SkillsError(`${op}: intake ${intake.id} is a ${intake.kind} intake, not a skill (WRONG_INTAKE_KIND)`);
    (err as SkillsError & { code?: string }).code = 'WRONG_INTAKE_KIND';
    throw err;
  }
  return intake;
}

/** Optional policy overrides for `decideIntake` (M7-02 plugin reuse). */
export interface DecideIntakeOptions {
  /** Event kind for the blocked transition (default `'skill.blocked'`). */
  eventKind?: string;
  /**
   * Allow a plugin intake (M7-02 `approvePlugin` internal call). The
   * default skill-called form refuses plugin rows with `WRONG_INTAKE_KIND`
   * so the skill path can never settle a plugin (kind isolation). Skills
   * callers must not pass this.
   */
  allowPluginIntake?: boolean;
}

/**
 * Classify one intake and apply the status consequence (M3-04): high risk
 * with no digest approval → `blocked` + `skill.blocked` event (once, on the
 * transition); medium (and low with an incomplete scan or unknown licence)
 * → `review`; an approval/override covering the current digest keeps
 * `approved`; low + known licence + completed scans → `review` is NOT set —
 * it stays `inspected`, eligible for one-click approval. Risk is always
 * recomputed from the stored findings, never trusted from `provisionalRisk`.
 */
export function decideIntake(store: Store, intakeId: string, actor: string, options: DecideIntakeOptions = {}): IntakeDecision {
  const intake = requireIntake(store, intakeId, 'decideIntake');
  if (!options.allowPluginIntake) requireSkillIntakeKind(intake, 'decideIntake');
  const findings = store.listSkillFindings(intakeId);
  const scanRuns = store.listSkillScanRuns(intakeId);
  const risk = classifyRisk(findings);
  const digestApprovals = intake.treeDigest === null
    ? []
    : store.listSkillApprovals(intakeId).filter((a) => a.treeDigest === intake.treeDigest);
  const incompleteScanners = latestIncompleteScanners(scanRuns);
  const decision: IntakeDecision = {
    intakeId,
    risk,
    status: intake.status,
    treeDigest: intake.treeDigest,
    licence: intake.licence,
    findings,
    scanRuns,
    approvalsForDigest: digestApprovals.length,
    incompleteScanners,
  };

  if (digestApprovals.length > 0) {
    if (intake.status !== SKILL_STATUS_APPROVED) {
      store.updateSkillStatus(intakeId, SKILL_STATUS_APPROVED);
      decision.status = SKILL_STATUS_APPROVED;
    }
    return decision;
  }

  if (risk === 'high') {
    if (intake.status !== SKILL_STATUS_BLOCKED) {
      store.withTransaction(() => {
        store.updateSkillStatus(intakeId, SKILL_STATUS_BLOCKED);
        store.appendEvent({
          kind: options.eventKind ?? 'skill.blocked',
          actor,
          payload: { intakeId, treeDigest: intake.treeDigest, risk },
        });
      });
      decision.status = SKILL_STATUS_BLOCKED;
    }
    return decision;
  }

  if (risk === 'medium' || incompleteScanners.length > 0 || intake.licence === null) {
    // Medium always reviews. Low by findings but with an incomplete scan or
    // an unknown licence also reviews: it is never approved as clean here.
    // (Unaffected low+known+complete intakes keep their `inspected` status.)
    if (
      risk === 'medium' ||
      incompleteScanners.length > 0 ||
      (intake.treeDigest !== null && intake.licence === null)
    ) {
      if (intake.status !== SKILL_STATUS_REVIEW) {
        store.updateSkillStatus(intakeId, SKILL_STATUS_REVIEW);
        decision.status = SKILL_STATUS_REVIEW;
      }
    }
    return decision;
  }

  return decision;
}

/** Input for `approveSkill`. */
export interface ApproveSkillInput {
  intakeId: string;
  /** Admitted principal; must be a local human (DW-022/DW-023). */
  principal: Principal;
  /** Approval time (epoch ms); defaults to now (tests pin it). */
  at?: number;
  /** Event kind for the approval row (default `'skill.approved'`; M7-02 passes `'plugin.approved'`). */
  eventKind?: string;
  /** Approval-row kind override (default: derived one-click/review; M7-02 passes `'plugin'`). */
  approvalKind?: string;
  /**
   * Internal plugin leg (M7-02 `approvePlugin` only): allow a plugin row.
   * The default skill-called form refuses plugin rows with
   * `WRONG_INTAKE_KIND` so the skill path can never approve a plugin.
   */
  allowPluginIntake?: boolean;
}

/** Result of `approveSkill` / `overrideSkill`. */
export interface ApprovalResult {
  intakeId: string;
  kind: string;
  treeDigest: string;
  approver: string;
  status: string;
}

/**
 * Approve the current digest of an inspected intake (local human only).
 * Low-risk + known licence + no incomplete scan → `one-click`. Anything else
 * approvable (medium review, low with unknown licence, low with incomplete
 * scan decided by a human with the state shown) → `review`. High risk is
 * refused here — it needs the per-digest owner override. Writes the approval
 * row and the `skill.approved` event; status → `approved`.
 */
export function approveSkill(store: Store, input: ApproveSkillInput): ApprovalResult {
  requireHumanPrincipal(input.principal);
  const intake = requireIntake(store, input.intakeId, 'approveSkill');
  if (!input.allowPluginIntake) requireSkillIntakeKind(intake, 'approveSkill');
  if (intake.treeDigest === null) throw new SkillsError(`approveSkill: intake ${input.intakeId} has not been inspected`);
  const decision = decideIntake(store, input.intakeId, input.principal.id, {
    allowPluginIntake: input.allowPluginIntake === true,
  });
  if (decision.approvalsForDigest > 0) {
    throw new SkillsError(`approveSkill: intake ${input.intakeId} is already approved for digest ${intake.treeDigest}`);
  }
  if (decision.risk === 'high') {
    throw new SkillsError(`approveSkill: intake ${input.intakeId} is high risk and blocked; an owner override with a reason is required`);
  }
  const oneClick =
    decision.risk === 'low' &&
    decision.licence !== null &&
    decision.incompleteScanners.length === 0;
  const kind = input.approvalKind ?? (oneClick ? 'one-click' : 'review');
  const at = input.at ?? Date.now();
  // Approval row, status and event land together or not at all.
  store.withTransaction(() => {
    store.recordSkillApproval({
      intakeId: input.intakeId,
      treeDigest: intake.treeDigest!,
      approver: input.principal.id,
      kind,
      reason: null,
    });
    store.updateSkillStatus(input.intakeId, SKILL_STATUS_APPROVED);
    store.appendEvent({
      kind: input.eventKind ?? 'skill.approved',
      actor: input.principal.id,
      payload: { intakeId: input.intakeId, treeDigest: intake.treeDigest, kind, risk: decision.risk, at },
    });
  });
  return {
    intakeId: input.intakeId,
    kind,
    treeDigest: intake.treeDigest,
    approver: input.principal.id,
    status: SKILL_STATUS_APPROVED,
  };
}

/** Input for `overrideSkill`. */
export interface OverrideSkillInput {
  intakeId: string;
  /** Admitted principal; must be the local owner (human). */
  principal: Principal;
  /** Recorded reason; empty after trimming is refused and nothing changes. */
  reason: string;
}

/**
 * Owner-override the exact current digest (local human only, DW-012):
 * requires a non-empty recorded reason; writes an approval row
 * (`kind: override`) and the `skill.overridden` event; status → `approved`
 * for that digest only — a changed copy gets a new digest and stays blocked
 * until itself overridden or cleared.
 */
export function overrideSkill(store: Store, input: OverrideSkillInput): ApprovalResult {
  requireHumanPrincipal(input.principal);
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (reason === '') {
    throw new SkillsError('overrideSkill: a non-empty reason is required to override a blocked skill');
  }
  const intake = requireSkillIntakeKind(requireIntake(store, input.intakeId, 'overrideSkill'), 'overrideSkill');
  if (intake.treeDigest === null) throw new SkillsError(`overrideSkill: intake ${input.intakeId} has not been inspected`);
  const decision = decideIntake(store, input.intakeId, input.principal.id);
  if (decision.risk !== 'high') {
    throw new SkillsError(`overrideSkill: intake ${input.intakeId} is not high risk; use approveSkill instead`);
  }
  store.withTransaction(() => {
    store.recordSkillApproval({
      intakeId: input.intakeId,
      treeDigest: intake.treeDigest!,
      approver: input.principal.id,
      kind: 'override',
      reason,
    });
    store.updateSkillStatus(input.intakeId, SKILL_STATUS_APPROVED);
    store.appendEvent({
      kind: 'skill.overridden',
      actor: input.principal.id,
      payload: { intakeId: input.intakeId, treeDigest: intake.treeDigest, reason },
    });
  });
  return {
    intakeId: input.intakeId,
    kind: 'override',
    treeDigest: intake.treeDigest,
    approver: input.principal.id,
    status: SKILL_STATUS_APPROVED,
  };
}

/** Input for `rejectSkill`. */
export interface RejectSkillInput {
  intakeId: string;
  principal: Principal;
}

/**
 * Decline a skill at review (local human only): writes NO approval row and
 * leaves the intake unapproved in quarantine (status stays `review`). The
 * spec's event vocabulary names only blocked/approved/overridden, so a
 * rejection appends no decision event.
 */
export function rejectSkill(store: Store, input: RejectSkillInput): { intakeId: string; status: string; approved: boolean } {
  requireHumanPrincipal(input.principal);
  const intake = requireSkillIntakeKind(requireIntake(store, input.intakeId, 'rejectSkill'), 'rejectSkill');
  const decision = decideIntake(store, input.intakeId, input.principal.id);
  const status = decision.status === SKILL_STATUS_APPROVED ? intake.status : decision.status;
  return { intakeId: input.intakeId, status, approved: false };
}

/** The never-labelled-safe verdict for one intake (DW-012/DW-022). */
export interface SkillVerdict {
  intakeId: string;
  risk: SkillFindingSeverity;
  status: string;
  /** Display label; never claims the skill is safe. */
  label: string;
  /** Scanner names excluded from the label because their run is incomplete. */
  incompleteScanners: string[];
  findingCounts: { high: number; medium: number; low: number };
  licence: string | null;
  treeDigest: string | null;
}

/**
 * Build the display verdict (ADR-024): with zero findings and no incomplete
 * runs the label is exactly "no findings by <scanners, versions> on <date>"
 * (built-in first); an incomplete scanner is excluded from the label and
 * listed separately; with findings the label states severity counts. The
 * word "safe" never appears.
 */
export function verdictFor(store: Store, intakeId: string, at: number = Date.now()): SkillVerdict {
  const intake = requireSkillIntakeKind(requireIntake(store, intakeId, 'verdictFor'), 'verdictFor');
  const findings = store.listSkillFindings(intakeId);
  const scanRuns = store.listSkillScanRuns(intakeId);
  const risk = classifyRisk(findings);
  const incompleteScanners = latestIncompleteScanners(scanRuns);
  const counts = { high: 0, medium: 0, low: 0 };
  for (const f of findings) counts[f.severity] += 1;

  let label: string;
  if (findings.length === 0 && incompleteScanners.length === 0) {
    const names = new Map<string, string | null>();
    names.set('builtin', null);
    for (const run of scanRuns) {
      if (run.completed) names.set(run.scanner, run.scannerVersion);
    }
    const list = [...names.entries()]
      .map(([name, version]) => (name === 'builtin' ? 'builtin' : `${name}@${version ?? 'unknown'}`))
      .join(', ');
    const date = new Date(at).toISOString().slice(0, 10);
    label = `no findings by ${list} on ${date}`;
  } else if (findings.length === 0) {
    const date = new Date(at).toISOString().slice(0, 10);
    label = `no findings by builtin on ${date}; incomplete scan(s): ${incompleteScanners.join(', ')}`;
  } else {
    label = `${counts.high} high, ${counts.medium} medium, ${counts.low} low finding(s)`;
    if (incompleteScanners.length > 0) label += `; incomplete scan(s): ${incompleteScanners.join(', ')}`;
  }

  return {
    intakeId,
    risk,
    status: intake.status,
    label,
    incompleteScanners,
    findingCounts: counts,
    licence: intake.licence,
    treeDigest: intake.treeDigest,
  };
}
