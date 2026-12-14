// Skill registry view-model (R-N04, DW-012; ADR-024/017): pure
// helpers over `GET /v1/skills/registry` rows and
// `POST /v1/skills/registry/:name/commands`. The server stays the
// authority (local scope + human-principal gate; promotion requires a
// recorded approval for the exact digest; revoke/rollback refuse
// revoked or unapproved targets); these helpers only decide which
// commands a row's state allows and the exact body each sends — the
// same division as plugins.ts.

/** One registry row as `GET /v1/skills/registry` serialises it (api.ts). */
export interface RegistryEntryView {
  name: string;
  digest: string;
  origin: string | null;
  licence: string | null;
  status: string;
  active: boolean;
  approver: string;
  approvedAt: number;
  intakeId: string;
  pinnedPath: string;
  createdAt: number;
  updatedAt: number;
}

/** One intake row the UI can promote from (subset of SkillIntakeView). */
export interface RegistryIntakeView {
  id: string;
  sourceName: string;
  status: string;
  licence: string | null;
  treeDigest: string | null;
}

/** The exact registry command set the serve handler accepts. */
export const REGISTRY_COMMANDS = [
  'promote',
  'approve-promote',
  'verify',
  'revoke',
  'rollback',
  'activate',
  'mark-path-verified',
] as const;

export type RegistryCommand = (typeof REGISTRY_COMMANDS)[number];

/** One agent skill path as `GET /v1/skills/paths` returns it. */
export interface SkillPathView {
  agentId: string;
  platform: string;
  path: string;
  verified: boolean;
}

/** Revoke applies to entries that are not already revoked. */
export function canRevokeEntry(entry: RegistryEntryView): boolean {
  return entry.status !== 'revoked';
}

/** Activation copies the active pinned entry only (both flags must hold). */
export function canActivateEntry(entry: RegistryEntryView): boolean {
  return entry.active === true && entry.status !== 'revoked';
}

/** Other approved, non-revoked digests of the same skill — rollback targets. */
export function rollbackCandidates(
  entry: RegistryEntryView,
  all: readonly RegistryEntryView[],
): RegistryEntryView[] {
  return all.filter(
    (r) => r.name === entry.name && r.digest !== entry.digest && r.status !== 'revoked',
  );
}

/** Rollback is offered only when another approved digest can be restored. */
export function canRollbackEntry(entry: RegistryEntryView, all: readonly RegistryEntryView[]): boolean {
  return rollbackCandidates(entry, all).length > 0;
}

/**
 * The promote-flavoured command an intake row offers: `promote` for an
 * already-approved intake (server re-checks the approval), and
 * `approve-promote` for a decidable one (`inspected` / `review`).
 * Blocked intakes offer nothing (the server refuses them too).
 */
export function promoteCommandForIntake(intake: RegistryIntakeView): 'promote' | 'approve-promote' | null {
  if (intake.status === 'approved') return 'promote';
  if (intake.status === 'inspected' || intake.status === 'review') return 'approve-promote';
  return null;
}

/** Same mapping, spelled for the view's handler wiring. */
export function intakePromoteCommand(intake: RegistryIntakeView): 'promote' | 'approve-promote' | null {
  return promoteCommandForIntake(intake);
}

export interface RegistryCommandExtras {
  intakeId?: string | undefined;
  toDigest?: string | undefined;
  taskId?: string | undefined;
  checkoutPath?: string | undefined;
  skillIds?: readonly string[] | undefined;
  agentId?: string | undefined;
  platform?: string | undefined;
}

/**
 * The exact POST body for one registry command (mirrors the serve
 * handler's field reads): digest-scoped verify/revoke, `digest` for
 * rollback, `intakeId` for promote flavours, the three required
 * activate fields, and `agentId`/`platform` for mark-path-verified.
 */
export function registryCommandBody(
  command: RegistryCommand,
  entry: RegistryEntryView,
  extras: RegistryCommandExtras = {},
): Record<string, unknown> {
  switch (command) {
    case 'verify':
      return { command, digest: entry.digest };
    case 'revoke':
      return { command, digest: entry.digest };
    case 'rollback':
      return { command, digest: extras.toDigest ?? '' };
    case 'promote':
    case 'approve-promote':
      return { command, intakeId: extras.intakeId ?? '' };
    case 'activate':
      return {
        command,
        taskId: extras.taskId ?? '',
        checkoutPath: extras.checkoutPath ?? '',
        skillIds: [...(extras.skillIds ?? [])],
      };
    case 'mark-path-verified':
      return {
        command,
        agentId: extras.agentId ?? 'opencode',
        platform: extras.platform ?? 'linux',
      };
  }
}

/** The inline-confirm prompt: exactly what will happen, before one send. */
export function confirmationText(
  entry: RegistryEntryView,
  command: RegistryCommand,
  extras: RegistryCommandExtras = {},
): string {
  const pin = `${entry.name}@${entry.digest}`;
  switch (command) {
    case 'verify':
      return `Re-verify ${pin}? The pinned copy's digest is recomputed and compared with the approved digest.`;
    case 'revoke':
      return `Revoke ${pin}? This digest can no longer be activated or promoted again.`;
    case 'rollback':
      return `Roll back ${entry.name} to digest ${extras.toDigest ?? '(none)'}? It becomes the active pinned version; ${pin} stays recorded.`;
    case 'promote':
      return `Promote intake ${extras.intakeId ?? ''} and pin ${pin}? The approved copy becomes the active registry version.`;
    case 'approve-promote':
      return `Approve and pin intake ${extras.intakeId ?? ''} (${pin})? Approval is recorded for this exact digest, then the copy is pinned.`;
    case 'activate':
      return `Activate ${pin} in checkout ${extras.checkoutPath ?? '(none)'} for task ${extras.taskId ?? '(none)'}?`;
    case 'mark-path-verified':
      return `Mark the ${extras.agentId ?? 'opencode'} skill path verified on ${extras.platform ?? 'linux'}?`;
  }
}

/**
 * Exactly one registry POST in flight per row + command (M8-03
 * single-flight precedent): repeat Confirm clicks while the POST
 * pends are dropped; the guard always re-arms on settle.
 */
export function sendRegistryCommandOnce(
  inFlight: Set<string>,
  rowKey: string,
  command: RegistryCommand,
  send: () => Promise<void>,
): Promise<void> {
  const key = `${rowKey}:${command}`;
  if (inFlight.has(key)) return Promise.resolve();
  inFlight.add(key);
  let result: Promise<void>;
  try {
    result = send();
  } catch (err) {
    inFlight.delete(key);
    throw err;
  }
  return result.then(
    () => { inFlight.delete(key); },
    (err: unknown) => { inFlight.delete(key); throw err; },
  );
}

/** One registry row as inert text: name@digest, state, licence, origin. */
export function registryRowText(entry: RegistryEntryView): string {
  const state = entry.status === 'revoked' ? 'revoked' : entry.active ? 'active' : 'inactive';
  return `${entry.name}@${entry.digest} — ${state} — licence ${entry.licence ?? 'unknown'} — origin ${entry.origin ?? 'unknown'}`;
}
