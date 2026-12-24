// Roles designer view-model (M10-04, DW-003; ADR-041 decision 6):
// pure edit operations over the /v1/roles config shapes. The server
// stays the authority (validation, human-principal gate, write through
// the config path — ADR-017); these helpers only shape the draft the
// user edits and the exact PUT body it sends.

export type RoleId = 'architect' | 'planner' | 'coder' | 'reviewer' | 'tester' | 'docs';

export const ROLE_IDS: readonly RoleId[] = ['architect', 'planner', 'coder', 'reviewer', 'tester', 'docs'];

export interface RoleRules {
  freeOnly: boolean;
  budgetCeiling: number | null;
  requireToolCalls: boolean;
}

export interface RoleAssignment {
  role: RoleId;
  enabled: boolean;
  chain: string[];
  rules: RoleRules;
}

export interface RolesConfig {
  version: 1;
  assignments: RoleAssignment[];
}

export interface RolesPreviewRole {
  role: RoleId;
  active: string | null;
  reason: string;
  fallbacks: Array<{ model: string; eligible: boolean; reasons: string[] }>;
}

export interface RolesPreview {
  computedAt: string;
  roles: RolesPreviewRole[];
}

export interface RoleModelCandidate {
  id: string;
  source: 'discovery' | 'overlay';
}

function cloneAssignment(a: RoleAssignment): RoleAssignment {
  return { role: a.role, enabled: a.enabled, chain: [...a.chain], rules: { ...a.rules } };
}

export function cloneRolesConfig(config: RolesConfig): RolesConfig {
  return { version: 1, assignments: config.assignments.map(cloneAssignment) };
}

/** Structural equality of two roles configs (drives the dirty guard). */
export function rolesEqual(a: RolesConfig, b: RolesConfig): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** True when the draft differs from the saved baseline. */
export function isDirty(draft: RolesConfig, saved: RolesConfig): boolean {
  return !rolesEqual(draft, saved);
}

function withAssignment(config: RolesConfig, role: RoleId, update: (a: RoleAssignment) => RoleAssignment): RolesConfig {
  return {
    version: 1,
    assignments: config.assignments.map((a) => (a.role === role ? update(cloneAssignment(a)) : cloneAssignment(a))),
  };
}

/** Move one chain entry by delta (-1 up / +1 down); ends are no-ops. */
export function moveChainEntry(config: RolesConfig, role: RoleId, index: number, delta: -1 | 1): RolesConfig {
  return withAssignment(config, role, (a) => {
    const target = index + delta;
    if (index < 0 || index >= a.chain.length || target < 0 || target >= a.chain.length) return a;
    const next = [...a.chain];
    const [entry] = next.splice(index, 1);
    next.splice(target, 0, entry as string);
    return { ...a, chain: next };
  });
}

/**
 * Move the entry at `from` to position `to` (drag-and-drop target);
 * out-of-range positions are no-ops.
 */
export function reorderChainEntry(config: RolesConfig, role: RoleId, from: number, to: number): RolesConfig {
  return withAssignment(config, role, (a) => {
    if (from < 0 || from >= a.chain.length || to < 0 || to >= a.chain.length) return a;
    const next = [...a.chain];
    const [entry] = next.splice(from, 1);
    next.splice(to, 0, entry as string);
    return { ...a, chain: next };
  });
}

/** Append a model to a chain; duplicates and blank ids are refused (no-op). */
export function addToChain(config: RolesConfig, role: RoleId, modelId: string): RolesConfig {
  const id = modelId.trim();
  if (id === '' || /\s/.test(id) || !id.includes('/')) return cloneRolesConfig(config);
  return withAssignment(config, role, (a) => {
    if (a.chain.includes(id)) return a;
    return { ...a, chain: [...a.chain, id] };
  });
}

/** Remove one chain entry by index; out-of-range is a no-op. */
export function removeFromChain(config: RolesConfig, role: RoleId, index: number): RolesConfig {
  return withAssignment(config, role, (a) => {
    if (index < 0 || index >= a.chain.length) return a;
    return { ...a, chain: a.chain.filter((_, i) => i !== index) };
  });
}

/** Patch one role's rules (partial); unknown fields are ignored by callers' typing. */
export function setRoleRules(config: RolesConfig, role: RoleId, patch: Partial<RoleRules>): RolesConfig {
  return withAssignment(config, role, (a) => ({ ...a, rules: { ...a.rules, ...patch } }));
}

/** Toggle one role's enabled flag. */
export function setRoleEnabled(config: RolesConfig, role: RoleId, enabled: boolean): RolesConfig {
  return withAssignment(config, role, (a) => ({ ...a, enabled }));
}

/** One role's assignment from a config (undefined when the role is absent). */
export function assignmentFor(config: RolesConfig, role: RoleId): RoleAssignment | undefined {
  const found = config.assignments.find((a) => a.role === role);
  return found ? cloneAssignment(found) : undefined;
}

export interface DiscoveryModelsView {
  agents?: Array<{ models?: string[] }>;
  gateways?: Array<{ models?: string[] }>;
  localServers?: Array<{ models?: Array<{ id: string }> }>;
}

export interface OverlayRowsView {
  provider?: string | null;
  model?: string | null;
}

/**
 * Candidate model ids for the chain picker: the union of discovery
 * models (agent-listed ids, gateway aliases, local-server model ids)
 * and overlay entries (`provider/model` where both parts exist),
 * discovery first, deduplicated. Ids without a `provider/model` shape
 * are kept only from discovery (a gateway alias may be routed through
 * its provider selection); overlay rows without a model are skipped.
 */
export function candidateModels(discovery: DiscoveryModelsView | null, overlay: readonly OverlayRowsView[]): RoleModelCandidate[] {
  const seen = new Set<string>();
  const out: RoleModelCandidate[] = [];
  const push = (id: string, source: RoleModelCandidate['source']): void => {
    const trimmed = id.trim();
    if (trimmed === '' || seen.has(trimmed)) return;
    seen.add(trimmed);
    out.push({ id: trimmed, source });
  };
  if (discovery) {
    for (const agent of discovery.agents ?? []) for (const id of agent.models ?? []) push(id, 'discovery');
    for (const gateway of discovery.gateways ?? []) for (const id of gateway.models ?? []) push(id, 'discovery');
    for (const server of discovery.localServers ?? []) for (const m of server.models ?? []) push(m.id, 'discovery');
  }
  for (const row of overlay) {
    if (row.provider && row.model) push(`${row.provider}/${row.model}`, 'overlay');
  }
  return out;
}

/** Candidates still addable to one chain (not already present). */
export function availableCandidates(candidates: readonly RoleModelCandidate[], chain: readonly string[]): RoleModelCandidate[] {
  const inChain = new Set(chain);
  return candidates.filter((c) => !inChain.has(c.id));
}

/** The exact PUT body; the server validates and stays the authority. */
export function rolesSaveBody(config: RolesConfig): { roles: RolesConfig } {
  return { roles: cloneRolesConfig(config) };
}

/**
 * The server message to show for a save refusal: a human-principal or
 * validation refusal must read verbatim, not as the generic
 * not-admitted copy the failure classifier produces for any 403.
 */
export function saveRefusalMessage(failure: { message: string }, serverMessage?: string): string {
  return serverMessage && serverMessage.trim() !== '' ? serverMessage : failure.message;
}

/**
 * Unsaved-roles navigation guard (M10-04 review correction): whether
 * leaving the Roles section must be intercepted. Pure so EVERY
 * navigation path (sidebar, palette section nav, palette task open,
 * dashboard task open) is held to the same rule — no path may call
 * `setSection` directly while the draft is dirty. Staying on Roles,
 * or a clean draft, is never guarded.
 */
export function rolesGuardNeeded(targetSection: string, dirty: boolean): boolean {
  return dirty === true && targetSection !== 'roles';
}

/** Scope gate (presentation only): roles edits need `local`, matching PUT /v1/roles. */
export function canEditRoles(scopes: readonly string[]): boolean {
  return scopes.includes('local');
}

export const ROLES_EMPTY_HINT = 'devweft roles set coder omniroute/coding-free-fallback';
export const ROLES_EMPTY_MESSAGE = 'No roles configuration loaded yet. The controller returns the saved roles here; create or edit them from the CLI first.';

/** WUX-33: the controller's role reason ids in plain words (an unknown id is shown as-is). */
const ROLE_REASON_TEXT: Readonly<Record<string, string>> = {
  'ranked-default': 'Best eligible model (no chain set)',
  'ranked-default-none': 'No eligible model — add a provider or a model',
  'chain-primary': 'First choice in your chain',
  'chain-fallback': 'Fallback: earlier choices are not eligible',
  'chain-blocked': 'No model in your chain is eligible',
  disabled: 'Role turned off',
};

export function roleReasonText(reason: string): string {
  return ROLE_REASON_TEXT[reason] ?? reason;
}
