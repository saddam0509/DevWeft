// Provider/agent registry model (R-U02b, UF-07/UF-08, DW-003/DW-022;
// ADR-041/019): pure view-state over the registry records — the hub/tui
// shared shape. Client validation mirrors the server's field rules so a
// dialog can refuse locally naming the field (no request sent), while
// the server stays authoritative (an exact refusal still maps verbatim).
// No secret ever lives here: a key enters as a password field, posts
// once to the vault, and only the returned id/fingerprint is retained.
import { canApprove } from './scope.ts';
import type { AgentRecordView, ProviderRecordView } from './api.ts';

// ---------------------------------------------------------------------------
// Record actions policy (design §3): which row controls render per record.
// The server re-checks every gate; this only keeps the UI honest — no
// control is rendered that the session cannot even attempt, and no
// rendered control is a placeholder (spec: "no rendered control SHALL be
// a placeholder").
// ---------------------------------------------------------------------------

export interface RegistryActionPolicy {
  /** Add-new controls (create a provider / a custom-cli agent). */
  canCreate: boolean;
  /** Enable: provider needs a human; agent needs local scope only. */
  canEnableProvider: boolean;
  canEnableAgent: boolean;
  /** Disable (both kinds): local scope only. */
  canDisable: boolean;
  /** Edit: providers + custom-cli agents need a human; discovered never. */
  canEditProvider: boolean;
  canEditAgent: boolean;
  /** Delete: provider needs a human; agent (custom-cli) needs local scope. */
  canDeleteProvider: boolean;
  canDeleteAgent: boolean;
}

/**
 * Derive the action policy from the session scopes. `sessionScopes()`
 * reports `['local']` for a cookie session (the human principal at the
 * local UI), so every action below renders for the normal UI session and
 * the server gate remains the authority; a session without `local`
 * renders the lists read-only.
 */
export function registryActionPolicy(scopes: readonly string[]): RegistryActionPolicy {
  const local = scopes.includes('local');
  const human = canApprove(scopes) && local;
  return {
    canCreate: human,
    canEnableProvider: human,
    canEnableAgent: local,
    canDisable: local,
    canEditProvider: human,
    canEditAgent: human,
    canDeleteProvider: human,
    canDeleteAgent: local,
  };
}

// ---------------------------------------------------------------------------
// Provider form validation (mirrors the API rules field-for-field)
// ---------------------------------------------------------------------------

export type ProviderKindField = 'known' | 'custom' | 'local';

export interface ProviderFormFields {
  /** Record id (create only; immutable on edit). */
  id: string;
  kind: ProviderKindField;
  displayName: string;
  baseUrl: string;
  /** Comma/newline separated owner-declared model ids (custom only). */
  modelsText: string;
  /**
   * A vault key id chosen by exact id (existing key) or left ''.
   * When `keySecret` is non-empty the secret is posted once to the
   * vault at save and this field is filled from the response.
   */
  keyId: string;
  /** Password field value; cleared immediately after the vault POST. */
  keySecret: string;
}

export const BLANK_PROVIDER_FIELDS: ProviderFormFields = {
  id: '',
  kind: 'custom',
  displayName: '',
  baseUrl: '',
  modelsText: '',
  keyId: '',
  keySecret: '',
};

/** Prefill the edit dialog from a record (never a secret — ids only). */
export function fieldsFromProvider(record: ProviderRecordView): ProviderFormFields {
  return {
    id: record.id,
    kind: record.kind,
    displayName: record.displayName ?? '',
    baseUrl: record.baseUrl ?? '',
    modelsText: (record.models ?? []).join('\n'),
    keyId: record.keyId ?? '',
    keySecret: '',
  };
}

/** Split a models textarea into trimmed, de-duplicated ids (order kept). */
export function parseModelsText(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/[,\n]/)) {
    const m = part.trim();
    if (m !== '' && !out.includes(m)) out.push(m);
  }
  return out;
}

const SHELL_METACHARS = /[;|&$`<>\n\r]/;

export function isLoopbackBaseUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return host === '127.0.0.1' || host === 'localhost' || host === '::1';
  } catch {
    return false;
  }
}

function originOf(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/**
 * Validate the provider dialog locally, mirroring the API rules. Returns
 * field-name → message (the same wording the server uses where the API
 * pins it); an empty record means valid. `editing` names the record on
 * edit (origin-change key-unbind warning keyed on its current baseUrl).
 */
export function validateProviderFields(
  fields: ProviderFormFields,
  mode: 'create' | 'edit',
  _editing?: ProviderRecordView | null,
): Record<string, string> {
  const issues: Record<string, string> = {};
  if (mode === 'create' && fields.id.trim() === '') {
    issues.id = 'id is required';
  }
  if (fields.kind === 'custom' && fields.baseUrl.trim() === '') {
    issues.baseUrl = 'baseUrl is required for a custom provider';
  }
  if (fields.kind === 'local') {
    if (fields.baseUrl.trim() === '' || !isLoopbackBaseUrl(fields.baseUrl.trim())) {
      issues.baseUrl = 'baseUrl must be a loopback URL for a local provider';
    }
  }
  if (fields.kind !== 'custom' && parseModelsText(fields.modelsText).length > 0) {
    issues.models = 'models may be declared only on a custom provider';
  }
  for (const m of parseModelsText(fields.modelsText)) {
    if (m.includes('\0') || SHELL_METACHARS.test(m)) {
      issues.models = 'models must be an array of non-empty model id strings';
      break;
    }
  }
  return issues;
}

/**
 * The `known → custom` conversion warning: when an existing `known`
 * record's baseUrl is changed, the record becomes `custom` and any bound
 * key unbinds (shown before save, never silently).
 */
export function providerEditWarnings(
  fields: ProviderFormFields,
  editing: ProviderRecordView,
  keyFingerprint?: string | null,
): string[] {
  const warnings: string[] = [];
  const baseUrlChanged = fields.baseUrl.trim() !== '' && originOf(fields.baseUrl) !== originOf(editing.baseUrl);
  if (editing.kind === 'known' && baseUrlChanged) {
    warnings.push('Editing the base URL converts this known provider to a custom provider.');
  }
  if (baseUrlChanged && (editing.keyId !== null && editing.keyId !== undefined)) {
    warnings.push(
      `Changing the base URL unbinds the bound key${keyFingerprint !== null && keyFingerprint !== undefined ? ` (…${keyFingerprint})` : ''}; the key stays in the vault and must be re-entered for the new origin.`,
    );
  }
  return warnings;
}

/** The create body for a validated form (secret never included). */
export function providerBodyFromFields(
  fields: ProviderFormFields,
  keyId: string,
): { id?: string; kind?: ProviderKindField; displayName?: string; baseUrl?: string; keyId?: string; models?: string[] } {
  const models = parseModelsText(fields.modelsText);
  return {
    ...(fields.id.trim() !== '' ? { id: fields.id.trim() } : {}),
    kind: fields.kind,
    ...(fields.displayName.trim() !== '' ? { displayName: fields.displayName.trim() } : {}),
    ...(fields.baseUrl.trim() !== '' ? { baseUrl: fields.baseUrl.trim() } : {}),
    ...(keyId !== '' ? { keyId } : {}),
    ...(models.length > 0 ? { models } : {}),
  };
}

/**
 * The update body for the edit dialog. Server semantics (verified
 * against `api/provider-agents.ts`): `models` present (even `[]`)
 * replaces the declared set, absent keeps it — so a custom record
 * always sends the parsed array, letting the owner clear it; a
 * non-custom record never sends `models` (the server refuses them).
 * `keyId` absent keeps the bound key — the server offers no unbind via
 * update (only a `baseUrl` origin change unbinds), so an empty key
 * choice simply omits the field.
 */
export function providerUpdateBodyFromFields(
  fields: ProviderFormFields,
  keyId: string,
): { displayName?: string; baseUrl?: string; keyId?: string; models?: string[] } {
  return {
    ...(fields.displayName.trim() !== '' ? { displayName: fields.displayName.trim() } : {}),
    ...(fields.baseUrl.trim() !== '' ? { baseUrl: fields.baseUrl.trim() } : {}),
    ...(keyId !== '' ? { keyId } : {}),
    ...(fields.kind === 'custom' ? { models: parseModelsText(fields.modelsText) } : {}),
  };
}

// ---------------------------------------------------------------------------
// Agent form validation (mirrors the API rules field-for-field)
// ---------------------------------------------------------------------------

export interface AgentFormFields {
  id: string;
  displayName: string;
  /** Executable + argv, one argument per line; first line is the executable. */
  commandText: string;
  sandboxLevel: 'L0' | 'L1' | 'L2';
}

export const BLANK_AGENT_FIELDS: AgentFormFields = {
  id: '',
  displayName: '',
  commandText: '',
  sandboxLevel: 'L0',
};

export function fieldsFromAgent(record: AgentRecordView): AgentFormFields {
  return {
    id: record.id,
    displayName: record.displayName ?? '',
    commandText: (record.command ?? []).join('\n'),
    sandboxLevel: (record.sandboxLevel === 'L1' || record.sandboxLevel === 'L2' ? record.sandboxLevel : 'L0') as AgentFormFields['sandboxLevel'],
  };
}

/** Split the command textarea into argv lines (blank lines dropped). */
export function parseCommandText(text: string): string[] {
  return text.split('\n').map((l) => l.trim()).filter((l) => l !== '');
}

/**
 * Validate the agent dialog locally against the same rules the API
 * enforces (absolute executable, no shell metacharacters, level in
 * L0–L2). The executable existence/writability check is server-side
 * (`lstat`) — the refusal still maps verbatim when it fires.
 */
export function validateAgentFields(fields: AgentFormFields, mode: 'create' | 'edit'): Record<string, string> {
  const issues: Record<string, string> = {};
  if (mode === 'create' && fields.id.trim() === '') {
    issues.id = 'id is required';
  }
  const argv = parseCommandText(fields.commandText);
  if (argv.length === 0) {
    issues.command = 'command is required and must be an argv array (strings only)';
  } else {
    for (const part of argv) {
      if (part.includes('\0') || SHELL_METACHARS.test(part)) {
        issues.command = 'command must be an argv array of plain strings: no shell operators, template syntax or NUL bytes';
        break;
      }
    }
    if (issues.command === undefined) {
      const exe = argv[0] as string;
      if (!(exe.startsWith('/') || /^[A-Za-z]:[\\/]/.test(exe))) {
        issues.command = 'command[0] must be an absolute executable path (no PATH lookup)';
      }
    }
  }
  if (!(fields.sandboxLevel === 'L0' || fields.sandboxLevel === 'L1' || fields.sandboxLevel === 'L2')) {
    issues.sandboxLevel = 'sandboxLevel must be one of L0, L1, L2';
  }
  return issues;
}

/** The create/update body for a validated agent form. */
export function agentBodyFromFields(fields: AgentFormFields): { id?: string; displayName?: string; command: string[]; sandboxLevel: string } {
  return {
    ...(fields.id.trim() !== '' ? { id: fields.id.trim() } : {}),
    ...(fields.displayName.trim() !== '' ? { displayName: fields.displayName.trim() } : {}),
    command: parseCommandText(fields.commandText),
    sandboxLevel: fields.sandboxLevel,
  };
}

// ---------------------------------------------------------------------------
// State words (never colour alone: icon + label, both themes)
// ---------------------------------------------------------------------------

export interface StateWord {
  /** Glyph rendered aria-hidden beside the word. */
  glyph: string;
  /** The exact word the row carries. */
  word: string;
  tone: 'ok' | 'failed' | 'review';
}

export function providerStateWord(record: ProviderRecordView): StateWord {
  if (!record.enabled) {
    const n = record.runningOnDisabledCount ?? 0;
    return {
      glyph: '⊘',
      word: n > 0 ? `Disabled · ${n} running` : 'Disabled',
      tone: 'failed',
    };
  }
  return { glyph: '✓', word: 'Enabled', tone: 'ok' };
}

export function agentStateWord(record: AgentRecordView): StateWord {
  if (!record.enabled) return { glyph: '⊘', word: 'Disabled', tone: 'failed' };
  return { glyph: '✓', word: 'Enabled', tone: 'ok' };
}

/** Contextual empty-state copy for both registry lists (spec wording). */
export const REGISTRY_EMPTY_MESSAGE = 'No providers or agents are registered yet.';
export const REGISTRY_EMPTY_HINT = 'devweft providers list';
export const AGENTS_EMPTY_HINT = 'devweft agents list';
