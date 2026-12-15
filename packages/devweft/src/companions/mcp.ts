// Per-task companion MCP connection through the specialist gate (DW-025;
// ADR-021; change design-companions task 3.2, R-P01i; design D6):
// connecting a companion's MCP server is a specialist activation using the
// existing approval + digest gate, scoped to one task. The caller presents
// the digest approved for that task; it must exactly match the digest the
// gate pinned (supplied by serve's binding from plugin intake's own
// `verifyBeforeStart` re-verification — never from the request body alone),
// and only then does the existing activator run: intake approval
// re-verified, live lease fence asserted, adapter started for that task's
// lease only. Disconnect deactivates the specialist and removes the
// registration, so no standing MCP connection survives the task. This
// module opens no socket and starts nothing itself — it delegates to the
// specialists port (specialists/index.ts) with the companion's capability
// tag; the MCP-level call path (mcp/index.ts `McpSpecialistSeam`) already
// exposes only live, per-task tools. Fail closed on every doubt: absent or
// mismatched digest, no MCP server, non-loopback endpoint, or an activator
// refusal all leave nothing connected.
import { BUILT_IN_MERMAID, DESIGN_COMPANIONS, listDesignCompanions } from './catalogue.ts';
import type { DesignCompanion } from './catalogue.ts';
import type { SpecialistActivator } from '../specialists/index.ts';

/**
 * The existing specialist activation port, narrowed to what this seam needs
 * (structurally the activator from `specialists/index.ts`): activate one
 * task's capability tags under its live lease, and deactivate at lease end.
 */
export type CompanionMcpActivator = Pick<SpecialistActivator, 'activateSpecialists' | 'deactivateAll'>;

/** One per-task MCP connection request. */
export interface CompanionMcpConnectInput {
  companionId: string;
  taskId: string;
  owner: string;
  token: number;
  /**
   * The digest approved for this task, presented by the caller. It must
   * exactly match the gate-pinned digest (`resolveApprovedDigest`); absent
   * or blank is refused as not approved. Never a standing approval.
   */
  approvedDigest?: string | undefined;
}

/** One live per-task MCP connection. Removed at disconnect. */
export interface CompanionMcpConnection {
  companionId: string;
  taskId: string;
  /** Specialist capability tag activated for this task. */
  capabilityTag: string;
  /** Plugin (specialist adapter) the activation started. */
  plugin: string;
  /** Tool names the adapter exposed for this task. */
  tools: string[];
}

export type CompanionMcpRefusalReason =
  | 'not-approved'
  | 'digest-mismatch'
  | 'no-mcp-server'
  | 'non-loopback-target'
  | 'already-connected'
  | 'activator-refused';

/** Connect outcome: connected (per-task only) or refused before any start. */
export type CompanionMcpConnectResult =
  | { connected: true; connection: CompanionMcpConnection }
  | {
      connected: false;
      companionId: string;
      reason: CompanionMcpRefusalReason;
      detail: string;
      alternatives: string[];
    };

/** The per-task companion MCP port. Open with `createCompanionMcpPort`. */
export interface CompanionMcpPort {
  connect(input: CompanionMcpConnectInput): Promise<CompanionMcpConnectResult>;
  /**
   * End one task's connection: deactivates the specialist and removes the
   * registration. Returns true when a connection was live.
   */
  disconnect(taskId: string): Promise<boolean>;
  /** The live connection for one task, or `null`. Never starts anything. */
  connectionFor(taskId: string): CompanionMcpConnection | null;
}

/** Dependencies for `createCompanionMcpPort`. */
export interface CompanionMcpPortOptions {
  /** The specialist activator port (specialists/index.ts). */
  activator: CompanionMcpActivator;
  /**
   * The digest the gate pinned for a companion's specialist (e.g. from
   * plugin intake's `verifyBeforeStart` re-verification), or `null` when no
   * approved specialist exists. Bound by serve — never the request.
   */
  resolveApprovedDigest(companionId: string): string | null;
  /** Catalogue entries; defaults to the approved companions. */
  entries?: readonly DesignCompanion[];
}

function mcpAlternatives(excludeId: string): string[] {
  const names = listDesignCompanions(DESIGN_COMPANIONS)
    .filter((view) => !view.mayBePaid && view.id !== excludeId)
    .map((view) => view.name);
  const out = [
    ...names.map((name) => `Use ${name}, a free companion`),
    `Use ${BUILT_IN_MERMAID.name}, the built-in free diagram route`,
    'Import exported design files (PNG, SVG, .excalidraw, .penpot) manually',
  ];
  return [...new Set(out)];
}

function refused(
  companionId: string,
  reason: CompanionMcpRefusalReason,
  detail: string,
): CompanionMcpConnectResult {
  return { connected: false, companionId, reason, detail, alternatives: mcpAlternatives(companionId) };
}

function entryFor(entries: readonly DesignCompanion[], companionId: string): DesignCompanion {
  // The built-in Mermaid (like launch.ts) resolves from its own catalogue
  // entry; it declares no MCP server, so it is refused below as such.
  if (companionId === BUILT_IN_MERMAID.id && !entries.some((c) => c.id === companionId)) {
    return BUILT_IN_MERMAID;
  }
  const entry = entries.find((c) => c.id === companionId && c.status === 'approved');
  if (entry === undefined) throw new Error(`unknown design companion: ${companionId}`);
  return entry;
}

function isLoopbackUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '::1';
  } catch {
    return false;
  }
}

/**
 * Create the per-task companion MCP port over the specialist activator.
 *
 * `connect` gate order (fail closed, nothing starts before every check):
 *  1. unknown/candidate id ⇒ throws `unknown design companion: <id>`;
 *  2. companion declares no MCP server ⇒ `no-mcp-server`;
 *  3. an evidenced MCP endpoint off loopback ⇒ `non-loopback-target`;
 *  4. no per-task approval presented, or the gate pinned no digest ⇒
 *     `not-approved`; a presented digest that differs from the pinned one ⇒
 *     `digest-mismatch` (constant-shape comparison, no partial match);
 *  5. the task already holds a connection ⇒ `already-connected`;
 *  6. the specialist activator decides (intake approval re-verified +
 *     digest re-check + live lease fence): a refusal is reported as
 *     `activator-refused`, a missing capability as `not-approved` — either
 *     way nothing is left connected.
 * Only an activation that actually started the companion's adapter registers
 * a connection, scoped to that task. `disconnect` deactivates the specialist
 * and drops the registration: no standing connection across tasks.
 */
export function createCompanionMcpPort(options: CompanionMcpPortOptions): CompanionMcpPort {
  if (!options.activator) throw new Error('createCompanionMcpPort: activator is required');
  if (!options.resolveApprovedDigest) throw new Error('createCompanionMcpPort: resolveApprovedDigest is required');
  const entries = options.entries ?? DESIGN_COMPANIONS;
  const live = new Map<string, CompanionMcpConnection>();

  return {
    async connect(input: CompanionMcpConnectInput): Promise<CompanionMcpConnectResult> {
      const entry = entryFor(entries, input.companionId);
      const mcp = entry.mcp;
      if (mcp === undefined) {
        return refused(
          entry.id,
          'no-mcp-server',
          'this companion exposes no MCP server to connect; nothing was connected',
        );
      }
      if (mcp.loopbackUrl !== undefined && !isLoopbackUrl(mcp.loopbackUrl)) {
        return refused(
          entry.id,
          'non-loopback-target',
          'the catalogue MCP endpoint is not on loopback, so the connection is refused',
        );
      }
      const presented = input.approvedDigest?.trim() ?? '';
      const pinned = options.resolveApprovedDigest(entry.id)?.trim() ?? '';
      if (presented === '' || pinned === '') {
        return refused(
          entry.id,
          'not-approved',
          'the user must approve this companion MCP connection for this task first; nothing was connected',
        );
      }
      if (presented !== pinned) {
        return refused(
          entry.id,
          'digest-mismatch',
          'the presented digest does not match the digest approved for this task; nothing was connected',
        );
      }
      if (live.has(input.taskId)) {
        return refused(
          entry.id,
          'already-connected',
          'this task already holds a companion MCP connection; disconnect it before connecting another',
        );
      }
      let activation;
      try {
        activation = await options.activator.activateSpecialists({
          taskId: input.taskId,
          owner: input.owner,
          token: input.token,
          needs: [mcp.capabilityTag],
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return refused(entry.id, 'activator-refused', `specialist activation refused: ${message}`);
      }
      const active = activation.active.find((a) => a.tools.length > 0);
      if (active === undefined) {
        return refused(
          entry.id,
          'not-approved',
          `no approved, digest-matching specialist provides ${mcp.capabilityTag}; nothing was connected`,
        );
      }
      const connection: CompanionMcpConnection = {
        companionId: entry.id,
        taskId: input.taskId,
        capabilityTag: mcp.capabilityTag,
        plugin: active.plugin,
        tools: [...active.tools],
      };
      live.set(input.taskId, connection);
      return { connected: true, connection };
    },

    async disconnect(taskId: string): Promise<boolean> {
      if (!live.has(taskId)) return false;
      live.delete(taskId);
      await options.activator.deactivateAll({ taskId }).catch(() => undefined);
      return true;
    },

    connectionFor(taskId: string): CompanionMcpConnection | null {
      return live.get(taskId) ?? null;
    },
  };
}
