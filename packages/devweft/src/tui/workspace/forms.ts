// Workspace forms (TUI-14): every field visible, Tab/Shift-Tab between
// fields and buttons, a focus ring, no hidden capital-letter sub-modes.
import type { ChatRoute, Field, FormId, FormState, WsCli, WsState, WsTask } from './store.ts';
import { currentProject } from './store.ts';

export const AUTO_AGENT = 'auto (free route)';
export const DEFAULT_MODEL = 'default';

export function makeForm(id: FormId, title: string, fields: Field[], submitLabel: string, context: Record<string, string> = {}): FormState {
  return { id, title, fields, focus: 0, error: null, busy: false, submitLabel, suggestions: [], sugIdx: 0, context };
}

export function slug(text: string, max = 40): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/g, '');
}

const modelOptions = (clis: readonly WsCli[], agent: string): string[] => [DEFAULT_MODEL, ...(clis.find((c) => c.id === agent)?.models ?? [])];

export function newTaskForm(s: WsState): FormState {
  const projects = (s.projects ?? []).map((p) => p.id);
  const clis = s.clis ?? [];
  return makeForm('new-task', 'New task', [
    { key: 'title', label: 'Title', kind: 'text', value: '', placeholder: 'Add a GET /hello endpoint' },
    { key: 'objective', label: 'Objective', kind: 'text', value: '', hint: 'what done looks like' },
    { key: 'acceptance', label: 'Acceptance', kind: 'text', value: '', hint: 'how to check it' },
    { key: 'change', label: 'Spec change', kind: 'text', value: '', hint: 'OpenSpec change name; blank = from the title' },
    { key: 'project', label: 'Project', kind: 'select', value: currentProject(s) ?? '', options: projects },
    { key: 'agent', label: 'Agent CLI', kind: 'select', value: AUTO_AGENT, options: [AUTO_AGENT, ...clis.map((c) => c.id)] },
    { key: 'model', label: 'Model', kind: 'select', value: DEFAULT_MODEL, options: [DEFAULT_MODEL] },
    { key: 'start', label: 'Start now (mark ready after creating)', kind: 'check', value: 'true' },
  ], 'Create');
}

export function newSessionForm(s: WsState): FormState {
  const projects = (s.projects ?? []).map((p) => p.id);
  const clis = s.clis ?? [];
  const first = clis[0]?.id ?? '';
  return makeForm('new-session', 'New agent session', [
    { key: 'project', label: 'Project', kind: 'select', value: currentProject(s) ?? '', options: projects },
    { key: 'agent', label: 'Agent CLI', kind: 'select', value: first, options: clis.map((c) => c.id), placeholder: 'no CLI detected' },
    { key: 'model', label: 'Model', kind: 'select', value: DEFAULT_MODEL, options: modelOptions(clis, first) },
    { key: 'prompt', label: 'Prompt', kind: 'text', value: '', hint: 'optional first message' },
    { key: 'worktree', label: 'Worktree', kind: 'text', value: '', hint: 'name for <repo>-worktrees/<name>; blank = project folder' },
  ], 'Start');
}

const autoField = { key: 'auto', label: 'Integrate automatically after a passed review', kind: 'check' as const, value: 'false' };

export const newProjectForm = (home: string): FormState => makeForm('new-project', 'New project', [
  { key: 'name', label: 'Name', kind: 'text', value: '', placeholder: 'my-app' },
  { key: 'folder', label: 'Folder', kind: 'path', value: '', hint: `blank = ${home}/Projects/<name>` },
  { key: 'branch', label: 'Default branch', kind: 'text', value: 'main' },
  { ...autoField },
], 'Create');

export const openRepoForm = (): FormState => makeForm('open-repo', 'Open repository', [
  { key: 'path', label: 'Repository path', kind: 'path', value: '', placeholder: '~/Projects/my-repo', hint: 'Tab completes, ↑/↓ pick' },
], 'Next');

export const confirmRepoForm = (path: string, id: string, branch: string): FormState => makeForm('confirm-repo', 'Register repository', [
  { key: 'id', label: 'Project id', kind: 'text', value: id },
  { key: 'branch', label: 'Target branch', kind: 'text', value: branch, hint: 'detected from the repository' },
  { ...autoField },
], 'Register', { path });

export const textForm = (id: FormId, title: string, label: string, submit: string, context: Record<string, string>, hint?: string): FormState =>
  makeForm(id, title, [{ key: 'text', label, kind: 'text', value: '', ...(hint ? { hint } : {}) }], submit, context);

export const editTaskForm = (t: WsTask): FormState => makeForm('edit-task', `Fill in — ${t.id}`, [
  { key: 'title', label: 'Title', kind: 'text', value: t.title ?? '' },
  { key: 'objective', label: 'Objective', kind: 'text', value: t.objective ?? '', hint: 'what done looks like' },
  { key: 'acceptance', label: 'Acceptance', kind: 'text', value: t.acceptance ?? '', hint: 'how to check it' },
], 'Save', { taskId: t.id });

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
export const providerForm = (raw: Record<string, unknown> | null): FormState => makeForm(raw ? 'provider-edit' : 'provider-add', raw ? `Edit provider — ${str(raw.id)}` : 'Add provider', [
  ...(raw ? [] : [
    { key: 'id', label: 'Id', kind: 'text' as const, value: '', placeholder: 'omniroute', hint: 'letters, digits, . _ -' },
    { key: 'kind', label: 'Kind', kind: 'select' as const, value: 'custom', options: ['custom', 'local', 'known'] },
  ]),
  { key: 'displayName', label: 'Name', kind: 'text', value: str(raw?.displayName) },
  { key: 'baseUrl', label: 'Base URL', kind: 'text', value: str(raw?.baseUrl), placeholder: 'http://127.0.0.1:20128/v1' },
  { key: 'keyId', label: 'Vault key id', kind: 'text', value: str(raw?.keyId), hint: 'from Vault (a key); blank = none' },
  // The controller refuses a models field on a non-custom record, even an empty one.
  ...(raw && raw.kind !== 'custom' ? [] : [{ key: 'models', label: 'Models', kind: 'text' as const, value: Array.isArray(raw?.models) ? (raw.models as unknown[]).join(', ') : '', hint: 'comma separated' }]),
], raw ? 'Save' : 'Add', raw ? { id: str(raw.id) } : {});

export const agentRegForm = (raw: Record<string, unknown> | null): FormState => makeForm(raw ? 'agent-edit' : 'agent-add', raw ? `Edit agent CLI — ${str(raw.id)}` : 'Add agent CLI', [
  ...(raw ? [] : [{ key: 'id', label: 'Id', kind: 'text' as const, value: '', placeholder: 'my-cli' }]),
  { key: 'displayName', label: 'Name', kind: 'text', value: str(raw?.displayName) },
  { key: 'command', label: 'Command', kind: 'text', value: Array.isArray(raw?.command) ? (raw.command as unknown[]).join(' ') : '', hint: 'argv, space separated' },
], raw ? 'Save' : 'Add', raw ? { id: str(raw.id) } : {});

export const accountForm = (): FormState => makeForm('account-add', 'Add account', [
  { key: 'id', label: 'Account id', kind: 'text', value: '', placeholder: 'work-claude' },
  { key: 'provider', label: 'Provider', kind: 'text', value: '', placeholder: 'anthropic' },
], 'Add');

export const vaultForm = (): FormState => makeForm('vault-add', 'Add provider key', [
  { key: 'provider', label: 'Provider', kind: 'text', value: '', placeholder: 'openai' },
  { key: 'label', label: 'Label', kind: 'text', value: '', placeholder: 'personal' },
  { key: 'secret', label: 'Secret', kind: 'secret', value: '', hint: 'sent once, never shown again' },
  { key: 'account', label: 'Account', kind: 'text', value: '', hint: 'optional' },
], 'Save key');

/** `30m`, `2h`, `1d`, or a local time (`2026-12-25 09:00`) → epoch ms in the future; null when unreadable or past. */
export function pauseUntil(text: string, now: number): number | null {
  const t = text.trim();
  const d = /^(\d+)\s*(m|h|d)$/i.exec(t);
  const ms = d ? now + Number(d[1]) * ({ m: 60_000, h: 3_600_000, d: 86_400_000 } as Record<string, number>)[d[2]!.toLowerCase()]! : t === '' ? NaN : new Date(t.replace(' ', 'T')).getTime();
  return Number.isFinite(ms) && ms > now ? ms : null;
}

export const accountPauseForm = (id: string): FormState => makeForm('account-pause', `Pause account — ${id}`, [
  { key: 'until', label: 'Pause for / until', kind: 'text', value: '2h', hint: '30m, 2h, 1d, or a local time like 2026-12-25 09:00' },
], 'Pause', { id });

export const vaultRotateForm = (id: string): FormState => makeForm('vault-rotate', `Rotate key — ${id}`, [
  { key: 'secret', label: 'New secret', kind: 'secret', value: '', hint: 'sent once, never shown again' },
], 'Rotate', { id });

export const vaultExportForm = (path: string): FormState => makeForm('vault-export', 'Export keys (encrypted)', [
  { key: 'path', label: 'File', kind: 'path', value: path },
  { key: 'passphrase', label: 'Passphrase', kind: 'secret', value: '', hint: 'needed to import it again' },
], 'Export');

export const vaultImportForm = (): FormState => makeForm('vault-import', 'Import keys', [
  { key: 'path', label: 'File', kind: 'path', value: '' },
  { key: 'passphrase', label: 'Passphrase', kind: 'secret', value: '' },
], 'Import');

export const configForm = (key: string, current: unknown): FormState => makeForm('config-edit', `Setting — ${key}`, [
  { key: 'value', label: 'Value', kind: 'text', value: Array.isArray(current) ? current.join(', ') : current === undefined || current === null ? '' : String(current), hint: Array.isArray(current) ? 'comma separated' : typeof current === 'boolean' ? 'true or false' : '' },
], 'Save', { key, type: Array.isArray(current) ? 'array' : typeof current });

export const chatModelForm = (routes: readonly ChatRoute[], cur: ChatRoute | null): FormState => {
  const labels = routes.map((r) => r.label);
  const route = cur && labels.includes(cur.label) ? cur.label : labels[0] ?? '';
  return makeForm('chat-model', 'Chat model', [
    { key: 'route', label: 'Route', kind: 'select', value: route, options: labels, placeholder: 'no provider or agent CLI registered' },
    { key: 'model', label: 'Model', kind: 'text', value: cur?.model ?? routes[0]?.model ?? '', hint: 'blank = the route default' },
  ], 'Use');
};
export const knowledgeForm = (q: string): FormState => makeForm('knowledge', 'Search knowledge', [{ key: 'text', label: 'Query', kind: 'text', value: q }], 'Search');

export const value = (f: FormState, key: string): string => (f.fields.find((x) => x.key === key)?.value ?? '').trim();

function setField(f: FormState, index: number, patch: Partial<Field>): FormState {
  return { ...f, error: null, fields: f.fields.map((x, i) => (i === index ? { ...x, ...patch } : x)) };
}

function cycle(f: FormState, index: number, delta: number, clis: readonly WsCli[]): FormState {
  const fld = f.fields[index];
  if (!fld || fld.kind !== 'select') return f;
  const opts = fld.options ?? [];
  if (opts.length === 0) return f;
  const cur = Math.max(0, opts.indexOf(fld.value));
  let next = setField(f, index, { value: opts[(cur + delta + opts.length) % opts.length] as string });
  if (fld.key === 'agent') {
    const mi = next.fields.findIndex((x) => x.key === 'model');
    if (mi >= 0) next = setField(next, mi, { options: modelOptions(clis, value(next, 'agent')), value: DEFAULT_MODEL });
  }
  return next;
}

export interface FormEnv { complete?: ((prefix: string) => string[]) | undefined; clis: readonly WsCli[] }
export interface FormStep { form: FormState; submit?: boolean; cancel?: boolean }

function refreshSuggestions(f: FormState, env: FormEnv): FormState {
  const fld = f.fields[f.focus];
  if (!fld || fld.kind !== 'path' || !env.complete) return { ...f, suggestions: [], sugIdx: 0 };
  return { ...f, suggestions: env.complete(fld.value).slice(0, 6), sugIdx: 0 };
}

/** Move focus over fields then [Submit] then [Cancel]. */
export function focusTo(f: FormState, index: number, env: FormEnv): FormState {
  const n = f.fields.length + 2;
  return refreshSuggestions({ ...f, focus: ((index % n) + n) % n }, env);
}

export function formKey(f: FormState, token: string, input: string, env: FormEnv): FormStep {
  if (f.busy) return { form: f };
  const n = f.fields.length;
  const fld = f.fields[f.focus];
  if (token === 'esc') return { form: f, cancel: true };
  if (token === 'ctrl-s') return { form: f, submit: true };
  if (token === 'shift-tab' || (token === 'up' && fld?.kind !== 'path')) return { form: focusTo(f, f.focus - 1, env) };
  if (fld?.kind === 'path' && f.suggestions.length > 0) {
    if (token === 'down') return { form: { ...f, sugIdx: (f.sugIdx + 1) % f.suggestions.length } };
    if (token === 'up') return { form: { ...f, sugIdx: (f.sugIdx - 1 + f.suggestions.length) % f.suggestions.length } };
    const pick = f.suggestions[f.sugIdx] as string;
    if (token === 'tab' && pick !== fld.value) return { form: refreshSuggestions(setField(f, f.focus, { value: pick }), env) };
  } else if (token === 'up' && fld?.kind === 'path') return { form: focusTo(f, f.focus - 1, env) };
  if (token === 'tab' || token === 'down') return { form: focusTo(f, f.focus + 1, env) };
  if (token === 'enter') {
    if (f.focus === n + 1) return { form: f, cancel: true };
    if (f.focus >= n - 1 || (f.focus === n - 2 && f.fields[n - 1]?.key === 'auto')) return { form: f, submit: true };
    return { form: focusTo(f, f.focus + 1, env) };
  }
  if (!fld) return { form: f };
  if (fld.kind === 'select') {
    if (token === 'left') return { form: cycle(f, f.focus, -1, env.clis) };
    if (token === 'right' || input === ' ') return { form: cycle(f, f.focus, 1, env.clis) };
    return { form: f };
  }
  if (fld.kind === 'check') {
    if (input === ' ' || token === 'left' || token === 'right') return { form: setField(f, f.focus, { value: fld.value === 'true' ? 'false' : 'true' }) };
    return { form: f };
  }
  if (token === 'backspace') return { form: refreshSuggestions(setField(f, f.focus, { value: [...fld.value].slice(0, -1).join('') }), env) };
  if (token === 'ctrl-u') return { form: refreshSuggestions(setField(f, f.focus, { value: '' }), env) };
  // Printable text only (paste arrives as one multi-char input).
  // eslint-disable-next-line no-control-regex
  const clean = input.replace(/[\u0000-\u001f\u007f]/g, '');
  if (clean === '' || token.startsWith('ctrl-')) return { form: f };
  return { form: refreshSuggestions(setField(f, f.focus, { value: fld.value + clean }), env) };
}

/** `POST /v1/tasks` body. No `branch`: the controller derives the only valid form, task/<id>-<slug>. */
export function taskBody(f: FormState, suffix: string): { id: string; projectId: string; title: string } & Record<string, string> {
  const title = value(f, 'title');
  const id = `${slug(title, 32) || 'task'}-${suffix}`;
  const agent = value(f, 'agent');
  const model = value(f, 'model');
  return {
    id, projectId: value(f, 'project'), title, changeName: value(f, 'change') || slug(title) || 'tasks',
    ...(value(f, 'objective') ? { objective: value(f, 'objective') } : {}),
    ...(value(f, 'acceptance') ? { acceptanceCriteria: value(f, 'acceptance') } : {}),
    ...(agent && agent !== AUTO_AGENT ? { agentId: agent } : {}),
    ...(model && model !== DEFAULT_MODEL ? { model } : {}),
  };
}

/** Required-field validation; null = ok. */
export function validate(f: FormState): string | null {
  switch (f.id) {
    case 'new-project': {
      const name = value(f, 'name');
      if (!/^[a-z0-9][a-z0-9._-]*$/i.test(name)) return 'Name: letters, digits, . _ - (start with a letter or digit)';
      return null;
    }
    case 'open-repo': return value(f, 'path') === '' ? 'Type a repository path' : null;
    case 'confirm-repo': return /^[a-z0-9][a-z0-9._-]*$/i.test(value(f, 'id')) ? null : 'Project id: letters, digits, . _ -';
    case 'new-task': {
      if (value(f, 'title') === '') return 'Title is required';
      if (value(f, 'project') === '') return 'Add a project first';
      if (value(f, 'start') === 'true' && (value(f, 'objective') === '' || value(f, 'acceptance') === '')) return 'To start now, fill Objective and Acceptance (or untick Start now)';
      const change = value(f, 'change');
      if (change !== '' && !/^[a-z0-9][a-z0-9-]*$/.test(change)) return 'Spec change: lowercase letters, digits and -';
      return null;
    }
    case 'new-session':
      if (value(f, 'project') === '') return 'Add a project first';
      if (value(f, 'agent') === '') return 'No agent CLI detected on this machine';
      return null;
    case 'edit-task': return value(f, 'title') === '' ? 'Title is required' : null;
    case 'provider-add': case 'agent-add': case 'account-add':
      if (!/^[a-z0-9][a-z0-9._-]*$/i.test(value(f, 'id'))) return 'Id: letters, digits, . _ - (start with a letter or digit)';
      if (f.id === 'agent-add' && value(f, 'command') === '') return 'Command is required';
      if (f.id === 'account-add' && value(f, 'provider') === '') return 'Provider is required';
      return null;
    case 'agent-edit': return value(f, 'command') === '' ? 'Command is required' : null;
    case 'provider-edit': case 'config-edit': return null;
    case 'vault-add': return value(f, 'provider') === '' || value(f, 'label') === '' || (f.fields.find((x) => x.key === 'secret')?.value ?? '') === '' ? 'Provider, label and secret are required' : null;
    case 'account-pause': return pauseUntil(f.fields.find((x) => x.key === 'until')?.value ?? '', Date.now()) === null ? 'Type a duration (30m, 2h, 1d) or a future local time' : null;
    case 'vault-rotate': return (f.fields.find((x) => x.key === 'secret')?.value ?? '') === '' ? 'Type the new secret' : null;
    case 'vault-export': case 'vault-import': return value(f, 'path') === '' || (f.fields.find((x) => x.key === 'passphrase')?.value ?? '') === '' ? 'File and passphrase are required' : null;
    case 'chat-model': return value(f, 'route') === '' ? 'Register a provider or agent CLI first (F4)' : null;
    case 'knowledge': return null;
    default: return value(f, 'text') === '' ? 'Type something first' : null;
  }
}

export const autoChoice = (f: FormState): { autoIntegrate?: true } => (value(f, 'auto') === 'true' ? { autoIntegrate: true } : {});
