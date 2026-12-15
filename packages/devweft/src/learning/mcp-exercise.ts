// Scoped loopback MCP exercise (learning-ai-engineering task 3.1,
// DW-025/DW-026; EDU-09; AC-19; ADR-013/018/026; design D4): the safe MCP
// example runs only through the existing loopback MCP surface with a
// least-privilege, read-first tool set and a per-call permission prompt
// recorded as evidence. The exercise grant is built by *intersection* with
// the host read-first allowlist, so write/destructive tools (`task_complete`,
// `checkpoint`, `browser.check`, specialist tools, external servers) are
// absent by construction — no caller-supplied list can add them. A pack
// cannot declare MCP tools or name an external server; such a declaration
// is refused at load at that field (R-Q01 validation shape) and the
// data-only exercise stays usable. The MCP seam is injected (the settled
// `listedToolsFor`/`handleToolCall` surface in production, a fake in
// tests), so this module runs fully offline and touches no network beyond
// the loopback seam it wraps. No store, no execution of pack content.
import { listedToolsFor } from '../mcp/index.ts';
import type { ToolOutcome } from '../mcp/index.ts';

/** Visible scope label carried by every exercise grant and evidence row. */
export const MCP_EXERCISE_LABEL = 'scoped-loopback-mcp-exercise' as const;

/**
 * The read-first allowlist: exactly the tools on the settled loopback MCP
 * surface (`knowledge.search`, `task.notes`) that read state and can never
 * mutate it. Everything else — `task_complete`, `checkpoint`,
 * `browser.check`, `specialist.*` — is excluded by construction.
 */
export const MCP_EXERCISE_TOOLS = ['knowledge.search', 'task.notes'] as const;

export type McpExerciseTool = (typeof MCP_EXERCISE_TOOLS)[number];

/** Write/destructive tool names that must never appear in an exercise grant. */
export const MCP_EXERCISE_WRITE_TOOLS = ['task_complete', 'checkpoint', 'browser.check'] as const;

/** Closed denied set recorded on every grant, in canonical order. */
export const MCP_EXERCISE_DENIED_TOOLS = [
  'task_complete',
  'checkpoint',
  'browser.check',
  'specialist.*',
  'external-server',
  'pack-declared-tool',
] as const;

const EXERCISE_TOOL_SET: ReadonlySet<string> = new Set<string>(MCP_EXERCISE_TOOLS);

/**
 * The exercise-scoped grant for one instance: loopback only, read-first
 * tools only. `requested` (if given) is *intersected* with the allowlist —
 * it can narrow the grant, never widen it past the read-first set.
 */
export interface McpExerciseGrant {
  instanceId: string;
  label: typeof MCP_EXERCISE_LABEL;
  loopbackOnly: true;
  tools: McpExerciseTool[];
  deniedTools: string[];
}

export function exerciseGrantFor(instanceId: string, requested?: readonly string[]): McpExerciseGrant {
  const narrowed = requested === undefined
    ? [...MCP_EXERCISE_TOOLS]
    : MCP_EXERCISE_TOOLS.filter((t) => requested.includes(t));
  return {
    instanceId,
    label: MCP_EXERCISE_LABEL,
    loopbackOnly: true,
    tools: narrowed,
    deniedTools: [...MCP_EXERCISE_DENIED_TOOLS],
  };
}

/** Settled-seam shape this exercise wraps: one fenced MCP tool call. */
export interface McpExerciseSeam {
  callTool(tool: string, args: Record<string, unknown>): Promise<ToolOutcome>;
}

/** Per-call permission prompt: the learner's approval must precede every call. */
export interface McpPermissionPrompt {
  prompt(tool: string): { approved: boolean; approver: string };
}

/** One recorded exercise call (or refusal): the evidence the learner sees. */
export interface McpExerciseEvidence {
  instanceId: string;
  label: typeof MCP_EXERCISE_LABEL;
  tool: string;
  /** Whether the permission prompt approved this call. */
  approved: boolean;
  approvedBy: string;
  loopbackOnly: true;
  outcome: 'ok' | 'failed' | 'refused';
  refusalReason?: McpExerciseRefusalReason;
  at: number;
}

export type McpExerciseRefusalReason =
  | 'tool-not-in-grant'
  | 'permission-denied'
  | 'invalid-input'
  | 'unknown-instance';

export type McpExerciseOutcome =
  | {
      status: 'ok';
      tool: McpExerciseTool;
      text: string;
      data?: Record<string, unknown>;
      loopbackOnly: true;
      approvedBy: string;
      evidence: McpExerciseEvidence;
    }
  | { status: 'failed'; tool: McpExerciseTool; text: string; evidence: McpExerciseEvidence }
  | {
      status: 'refused';
      reason: McpExerciseRefusalReason;
      detail: string;
      evidence?: McpExerciseEvidence;
    };

export interface McpExerciseOptions {
  /** Injected settled-seam fake/real caller; the only path to a tool call. */
  seam: McpExerciseSeam;
  /** Per-call permission prompt (injected; the learner approves each call). */
  permission: McpPermissionPrompt;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: () => number;
}

/** The exercise port: grant-scoped, prompted calls with recorded evidence. */
export interface McpExercise {
  grantFor(instanceId: string): McpExerciseGrant;
  call(
    instanceId: string,
    tool: string,
    args: Record<string, unknown>,
  ): Promise<McpExerciseOutcome>;
  evidenceFor(instanceId: string): McpExerciseEvidence[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Create the scoped MCP exercise. Calls reach the injected seam only when
 * the tool is in the exercise grant *and* the per-call permission prompt
 * approved it — in that order, so an out-of-grant tool never even prompts.
 * Every attempted call (including refusals) is recorded as evidence for
 * its instance; a seam failure is recorded honestly as `failed`, never
 * reported as success.
 */
export function createMcpExercise(options: McpExerciseOptions): McpExercise {
  const now = options.now ?? Date.now;
  const evidence: McpExerciseEvidence[] = [];

  function record(row: McpExerciseEvidence): McpExerciseEvidence {
    const copy: McpExerciseEvidence = { ...row };
    evidence.push(copy);
    return { ...copy };
  }

  function refused(
    instanceId: string,
    tool: string,
    reason: McpExerciseRefusalReason,
    detail: string,
    approved: boolean,
    approvedBy: string,
  ): McpExerciseOutcome {
    const row = record({
      instanceId,
      label: MCP_EXERCISE_LABEL,
      tool,
      approved,
      approvedBy,
      loopbackOnly: true,
      outcome: 'refused',
      refusalReason: reason,
      at: now(),
    });
    return { status: 'refused', reason, detail, evidence: row };
  }

  return {
    grantFor(instanceId: string): McpExerciseGrant {
      return exerciseGrantFor(instanceId);
    },

    async call(
      instanceId: string,
      tool: string,
      args: Record<string, unknown>,
    ): Promise<McpExerciseOutcome> {
      if (typeof instanceId !== 'string' || instanceId.trim() === '') {
        return {
          status: 'refused',
          reason: 'unknown-instance',
          detail: 'the MCP exercise needs an instance id; no call was made',
        };
      }
      if (typeof tool !== 'string' || tool.trim() === '' || !isRecord(args)) {
        return {
          status: 'refused',
          reason: 'invalid-input',
          detail: 'the MCP exercise needs a tool name and an arguments object; no call was made',
        };
      }
      // Grant check first, by construction: absent tools never prompt and
      // never reach the seam, whatever the caller asked for.
      if (!EXERCISE_TOOL_SET.has(tool)) {
        return refused(
          instanceId,
          tool,
          'tool-not-in-grant',
          `${tool} is not in the exercise grant (read-first: ${MCP_EXERCISE_TOOLS.join(', ')}); write, destructive, specialist and external tools are absent by construction and no call was made`,
          false,
          '',
        );
      }
      const granted = tool as McpExerciseTool;
      const verdict = options.permission.prompt(granted);
      if (!verdict.approved) {
        return refused(
          instanceId,
          granted,
          'permission-denied',
          `the learner refused the permission prompt for ${granted}; no call was made`,
          false,
          verdict.approver,
        );
      }
      const outcome = await options.seam.callTool(granted, args);
      const row = record({
        instanceId,
        label: MCP_EXERCISE_LABEL,
        tool: granted,
        approved: true,
        approvedBy: verdict.approver,
        loopbackOnly: true,
        outcome: outcome.ok ? 'ok' : 'failed',
        at: now(),
      });
      if (!outcome.ok) return { status: 'failed', tool: granted, text: outcome.text, evidence: row };
      const ok: McpExerciseOutcome = {
        status: 'ok',
        tool: granted,
        text: outcome.text,
        loopbackOnly: true,
        approvedBy: verdict.approver,
        evidence: row,
      };
      if (outcome.data !== undefined) ok.data = outcome.data;
      return ok;
    },

    evidenceFor(instanceId: string): McpExerciseEvidence[] {
      return evidence
        .filter((e) => e.instanceId === instanceId)
        .map((e) => ({ ...e }));
    },
  };
}

// --- Pack admission: packs declare no MCP tools (design D4) ---

export type ExercisePackRefusalReason = 'pack-declared-mcp-tool';

export type ExercisePackAdmission =
  | { status: 'ok' }
  | { status: 'refused'; reason: ExercisePackRefusalReason; detail: string };

const MCP_FIELD_NAMES = new Set(['mcp', 'mcpTools', 'mcp_tools', 'mcpServer', 'mcpServers', 'externalMcpServer']);

function findMcpField(value: unknown, path: string): string | null {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = findMcpField(value[i], `${path}.${i}`);
      if (hit !== null) return hit;
    }
    return null;
  }
  if (!isRecord(value)) return null;
  for (const [key, child] of Object.entries(value)) {
    const childPath = path === '' ? key : `${path}.${key}`;
    if (MCP_FIELD_NAMES.has(key)) return childPath;
    const hit = findMcpField(child, childPath);
    if (hit !== null) return hit;
  }
  return null;
}

/**
 * Admit a data-only exercise pack body. A pack that declares MCP tools or
 * names an external MCP server — at any depth — is refused at that field:
 * tools are host-scoped (design D4), and a pack-declared tool call would be
 * code execution by another name (R-Q03). Refusal contacts nothing; the
 * data-only exercise stays usable.
 */
export function admitExercisePackBody(body: unknown): ExercisePackAdmission {
  const hit = findMcpField(body, '');
  if (hit !== null) {
    const field = hit.split('.').pop() ?? hit;
    return {
      status: 'refused',
      reason: 'pack-declared-mcp-tool',
      detail: `pack declares "${field}" at ${hit}: exercise packs are data only and cannot declare MCP tools or name an external server; the host-scoped loopback exercise is unaffected`,
    };
  }
  return { status: 'ok' };
}

/**
 * The host allowlist as listed on the settled loopback surface — used by
 * tests and callers to confirm every exercise tool really exists there.
 * Delegates to `listedToolsFor`; the exercise never invents a tool name.
 */
export function exerciseToolsOnSettledSurface(taskId: string): string[] {
  const listed = new Set(listedToolsFor(taskId).map((t) => t.name));
  return MCP_EXERCISE_TOOLS.filter((t) => listed.has(t));
}
