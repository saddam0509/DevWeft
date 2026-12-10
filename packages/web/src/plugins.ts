// Plugin approvals view-model (M8-03, DW-012/DW-022; ADR-034/019/018):
// pure helpers over the /v1/plugins read shapes. The server stays the
// authority (local-scope admission, human-principal check, and the
// full-network acknowledgement refusal); these helpers only decide what
// the UI offers and what exact command body it sends.

export interface PluginIntakeView {
  id: string;
  sourceName: string;
  origin: string | null;
  licence: string | null;
  treeDigest: string | null;
  provisionalRisk: string | null;
  status: string;
  createdAt: number;
  updatedAt: number;
}

export interface PluginFindingView {
  severity: string;
  code: string;
  filePath: string | null;
  line: number | null;
  message: string;
}

/** One plugin detail (`GET /v1/plugins/:id`): intake row + approval description. */
export interface PluginDetailView extends PluginIntakeView {
  name: string;
  version: string;
  port: string;
  protocol: string;
  pluginKind: string;
  entry: string[];
  readPaths: string[];
  writePaths: string[];
  origins: string[];
  maxMemoryMb: number;
  maxTimeMs: number;
  /** True when origins are declared: the plugin gets full network access. */
  fullNetwork: boolean;
  windowsReducedIsolation: boolean;
  risk: string;
  warnings: string[];
  /** Human-readable approval description (the server's `describeForApproval` text). */
  text: string;
  findings: PluginFindingView[];
}

export type PluginCommand = 'approve' | 'reject' | 'revoke';

export type PluginCommandBody =
  | { command: 'approve'; acknowledgeFullNetwork: boolean }
  | { command: 'reject' | 'revoke' };

/** A plugin needs the explicit full-network acknowledgement when it declares origins. */
export function requiresAcknowledgement(detail: Pick<PluginDetailView, 'fullNetwork'>): boolean {
  return detail.fullNetwork === true;
}

/**
 * The exact POST body for one plugin decision. The flag is sent only
 * for `approve` and is `true` only when the approver ticked the
 * acknowledgement — the server refuses `true`-less approvals of
 * origin-declaring plugins regardless (ADR-034).
 */
export function pluginCommandBody(command: PluginCommand, detail: PluginDetailView, acknowledged = false): PluginCommandBody {
  if (command === 'approve') {
    return { command, acknowledgeFullNetwork: acknowledged === true };
  }
  return { command };
}

/**
 * Statuses a human can still decide: `inspected` (low risk, one-click
 * eligible) and `review` (medium / gaps). `blocked` is refused
 * server-side with no control; `approved`/`revoked` are settled.
 */
export function canDecidePlugin(plugin: Pick<PluginIntakeView, 'status'>): boolean {
  return plugin.status === 'inspected' || plugin.status === 'review';
}

/** Revoke applies to approved plugins only (the API refuses other states). */
export function canRevokePlugin(plugin: Pick<PluginIntakeView, 'status'>): boolean {
  return plugin.status === 'approved';
}

/** One list row as inert text: id, name, state, digest, licence. */
export function pluginRowText(plugin: PluginIntakeView): string {
  const digest = plugin.treeDigest ?? '(not inspected)';
  const licence = plugin.licence ?? 'unknown';
  return `${plugin.id} — ${plugin.sourceName} — ${plugin.status} — digest ${digest} — licence ${licence}`;
}

/** The confirmation prompt: exactly what is being decided, before one send. */
export function confirmationText(plugin: PluginDetailView, command: PluginCommand): string {
  const verb = command === 'approve' ? 'Approve' : command === 'reject' ? 'Reject' : 'Revoke';
  const digest = plugin.treeDigest ?? '(not inspected)';
  return `${verb} ${plugin.id} (${plugin.name}, digest ${digest}, status ${plugin.status})?`;
}

/** One stored finding as a single inert text line. */
export function findingLine(finding: PluginFindingView): string {
  const where = finding.filePath === null ? '' : finding.line === null ? ` ${finding.filePath}` : ` ${finding.filePath}:${finding.line}`;
  return `${finding.severity} ${finding.code}${where} — ${finding.message}`;
}

/**
 * Exactly one decision POST in flight (M8-03 final review): the
 * confirmation promise may fire again while its fetch is still pending
 * (rapid double-click, keyboard repeat), so repeat sends for the same
 * id + command are dropped until the first settles. The guard is keyed
 * per id + command — a different plugin or command is not blocked —
 * and always re-arms on settle, so a failed send can be retried.
 * `send` stays injectable so the live container and the test drive the
 * same code path.
 */
export function sendPluginDecisionOnce(
  inFlight: Set<string>,
  id: string,
  command: PluginCommand,
  send: () => Promise<void>,
): Promise<void> {
  const key = `${id}:${command}`;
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
