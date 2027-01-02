// Connections (F4) and Settings (F5) tables: which routes each tab reads and
// how a body becomes rows (cells for the list, key/value detail for the right
// pane). Pure, so the web shapes are tested without a controller. Secrets are
// never part of any body these routes return; values named like one are masked.
import type { TableRow, TableTab } from './store.ts';

export interface Column { title: string; w: number }
export const COLUMNS: Record<TableTab, Column[]> = {
  providers: [{ title: 'provider', w: 20 }, { title: 'kind', w: 7 }, { title: 'state', w: 9 }, { title: 'base url', w: 30 }, { title: 'models', w: 7 }],
  router: [{ title: 'source', w: 20 }, { title: 'status', w: 18 }, { title: 'today', w: 14 }, { title: 'order', w: 6 }],
  accounts: [{ title: 'account', w: 20 }, { title: 'provider', w: 14 }, { title: 'signed in', w: 10 }, { title: 'availability', w: 22 }],
  agents: [{ title: 'agent', w: 18 }, { title: 'kind', w: 11 }, { title: 'state', w: 9 }, { title: 'command', w: 30 }],
  models: [{ title: 'provider', w: 16 }, { title: 'model', w: 34 }, { title: 'price', w: 9 }, { title: 'context', w: 9 }],
  vault: [{ title: 'key', w: 18 }, { title: 'provider', w: 12 }, { title: 'label', w: 16 }, { title: 'fingerprint', w: 12 }, { title: 'verified', w: 9 }],
  settings: [{ title: 'setting', w: 24 }, { title: 'value', w: 40 }],
  security: [{ title: 'item', w: 24 }, { title: 'value', w: 40 }],
  device: [{ title: 'reading', w: 24 }, { title: 'value', w: 40 }],
  'local-models': [{ title: 'model', w: 28 }, { title: 'fit', w: 14 }, { title: 'size', w: 10 }, { title: 'note', w: 30 }],
  plugins: [{ title: 'plugin', w: 24 }, { title: 'agent', w: 12 }, { title: 'state', w: 14 }, { title: 'summary', w: 36 }],
  knowledge: [{ title: 'source', w: 30 }, { title: 'match', w: 50 }],
  recipes: [{ title: 'recipe', w: 24 }, { title: 'summary', w: 50 }],
  setup: [{ title: 'item', w: 26 }, { title: 'state', w: 40 }],
  about: [{ title: 'item', w: 26 }, { title: 'value', w: 44 }],
};

const obj = (v: unknown): Record<string, unknown> => (v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
const SECRET = /secret|password|passphrase|token|apikey|api_key|privatekey/i;

export function show(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return v.every((x) => typeof x !== 'object' || x === null) ? (v.length === 0 ? '—' : v.map(show).join(', ')) : `${v.length} item(s)`;
  return JSON.stringify(v);
}

/** Nested object → "a.b: value" pairs, depth-limited; secret-looking keys masked. */
export function flatten(v: unknown, prefix = '', depth = 0): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const [k, val] of Object.entries(obj(v))) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (SECRET.test(k) && typeof val === 'string' && val !== '') { out.push([key, '•••• (hidden)']); continue; }
    if (val !== null && typeof val === 'object' && !Array.isArray(val) && depth < 2) out.push(...flatten(val, key, depth + 1));
    else if (Array.isArray(val) && val.some((x) => x !== null && typeof x === 'object') && depth < 1) {
      val.slice(0, 20).forEach((x, i) => out.push(...flatten(x, `${key}[${i}]`, depth + 1)));
    } else out.push([key, show(val)]);
  }
  return out;
}

const row = (key: string, cells: unknown[], raw: unknown, tone?: string): TableRow => ({ key, cells: cells.map(show), detail: flatten(raw), raw: obj(raw), ...(tone ? { tone } : {}) });
const list = (body: unknown, ...keys: string[]): unknown[] => {
  if (Array.isArray(body)) return body;
  const o = obj(body);
  for (const k of [...keys, 'rows', 'items']) if (Array.isArray(o[k])) return o[k] as unknown[];
  return [];
};
const str = (v: unknown): string => (typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v));
/** An object of named readings (`{a: 1, b: {...}}`) as one row per top-level key. */
export function kvRows(body: unknown): TableRow[] {
  return Object.entries(obj(body)).map(([k, v]) => ({ key: k, cells: [k, v !== null && typeof v === 'object' && !Array.isArray(v) ? flatten(v).map(([a, b]) => `${a}=${b}`).join(' · ') : show(v)], detail: v !== null && typeof v === 'object' ? flatten(v) : [[k, show(v)]], raw: obj(v) }));
}

export const providerRows = (body: unknown): TableRow[] => list(body).map((p) => {
  const o = obj(p);
  return row(str(o.id), [o.displayName ?? o.id, o.kind, o.enabled === false ? 'disabled' : 'enabled', o.baseUrl, Array.isArray(o.models) ? o.models.length : 0], p, o.enabled === false ? 'muted' : 'done');
});

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

const routerStatusWord = (status: string, lockReason: string | null): string => {
  switch (status) {
    case 'ready': return 'Ready';
    case 'off': return 'Off';
    case 'needs-key': return 'Needs a key';
    case 'needs-consent': return 'Needs your OK';
    case 'cooling': return 'Busy, back soon';
    case 'locked': return lockReason !== null && lockReason.includes('region') ? 'Not available in your region' : 'Key rejected';
    case 'unreachable': return 'Not running';
    default: return status;
  }
};

const routerStatusTone = (status: string): string | undefined => {
  switch (status) {
    case 'ready': return 'done';
    case 'needs-key': case 'needs-consent': return 'blocked';
    case 'locked': return 'failed';
    case 'off': case 'unreachable': return 'muted';
    default: return undefined;
  }
};

export const routerSourceRows = (body: unknown): TableRow[] => {
  const o = obj(body);
  const mode = str(o.mode);
  const sources = Array.isArray(o.sources) ? o.sources.map(obj) : [];
  const ordered = mode === 'manual'
    ? sources.slice().sort((a, b) => {
        const pa = num(a.priority); const pb = num(b.priority);
        if (pa === undefined && pb === undefined) return 0;
        if (pa === undefined) return 1;
        if (pb === undefined) return -1;
        return pa - pb;
      })
    : sources;
  return ordered.map((s) => {
    const status = str(s.status) ?? '';
    const label = str(s.label) ?? str(s.id) ?? '';
    const ut = obj(s.usageToday);
    const todayReq = num(ut.requests);
    const todayTok = num(ut.tokens);
    const order = mode === 'manual' && typeof s.priority === 'number' ? `#${s.priority + 1}` : '—';
    const tone = routerStatusTone(status);
    const detail: Array<[string, string]> = [
      ['tier', str(s.tier) ?? ''],
      ['terms', str(s.terms) ?? ''],
      ['limits note', str(s.limitsNote) ?? ''],
      ['verified on', str(s.verifiedOn) ?? '—'],
      ['usage tokens today', String(todayTok ?? 0)],
    ];
    if (str(s.warning) !== '') detail.push(['warning', str(s.warning)!]);
    if (Array.isArray(s.consentReasons) && s.consentReasons.length > 0) {
      detail.push(['consent reasons', (s.consentReasons as unknown[]).map(String).join(', ')]);
    }
    const raw: Record<string, unknown> = {
      id: str(s.id), enabled: s.enabled === true, status, terms: str(s.terms) ?? '',
      warning: str(s.warning) ?? null,
      consentReasons: Array.isArray(s.consentReasons) ? s.consentReasons : [],
      auth: str(s.auth) ?? '', mode,
      orderedIds: ordered.map((x) => str(x.id) ?? ''),
    };
    const out: TableRow = { key: str(s.id), cells: [label, routerStatusWord(status, str(s.lockReason) ?? null), todayReq === undefined ? '—' : `${todayReq} req`, order].map(show), detail, raw };
    if (tone !== undefined) out.tone = tone;
    return out;
  });
};
export function accountRows(accounts: unknown, quota: unknown): TableRow[] {
  const q = new Map(list(quota).map((r) => [str(obj(r).id), obj(r)]));
  return list(accounts).map((a) => {
    const o = obj(a);
    const av = obj(q.get(str(o.id))?.availability);
    const state = av.state === 'limit-paused' ? `paused until ${new Date(Number(av.pausedUntil)).toLocaleString()}` : av.state === 'available' ? 'available' : o.pausedUntil ? 'paused' : 'unknown';
    return row(str(o.id), [o.id, o.provider, o.signedIn === true ? 'yes' : 'no', state], { ...o, ...q.get(str(o.id)) }, o.signedIn === true ? 'done' : 'muted');
  });
}
export const agentRegRows = (body: unknown): TableRow[] => list(body).map((a) => {
  const o = obj(a);
  return row(str(o.id), [o.displayName ?? o.id, o.kind, o.enabled === false ? 'disabled' : 'enabled', Array.isArray(o.command) ? o.command.join(' ') : ''], a, o.enabled === false ? 'muted' : 'done');
});
export const modelRows = (body: unknown): TableRow[] => list(body).map((m, i) => {
  const o = obj(m);
  const e = obj(o.entry);
  // cost is { input, output } per million tokens: print it, never as JSON.
  const cost = obj(e.cost);
  const costText = typeof cost.input === 'number' || typeof cost.output === 'number'
    ? (cost.input === 0 && cost.output === 0 ? 'free' : `$${cost.input ?? '?'}/$${cost.output ?? '?'}`) : undefined;
  const price = o.priceClass ?? e.priceClass ?? (typeof e.price === 'string' ? e.price : undefined) ?? costText ?? (e.free === true ? 'free' : undefined);
  return row(`${str(o.provider)}/${str(o.model)}#${i}`, [o.provider, o.model, price, e.contextWindow ?? e.context], m, price === 'free' ? 'done' : undefined);
});
export const vaultRows = (body: unknown): TableRow[] => list(body).map((k) => {
  const o = obj(k);
  const verified = o.lastVerifiedOk === true ? 'ok' : o.lastVerifiedOk === false ? 'failed' : 'never';
  return row(str(o.id), [o.id, o.provider, o.label, o.fingerprint, verified], k, verified === 'ok' ? 'done' : verified === 'failed' ? 'failed' : 'muted');
});
export function configRows(config: unknown, doctor: unknown): TableRow[] {
  const values = obj(obj(config).values);
  const rows = Object.entries(values).map(([k, v]) => ({ key: `config:${k}`, cells: [k, show(v)], detail: [['key', k], ['value', show(v)], ['edit', 'e changes it (PUT /v1/config/<key>)']] as Array<[string, string]>, raw: { key: k, value: v } as Record<string, unknown> }));
  for (const c of list(doctor, 'checks')) {
    const o = obj(c);
    rows.push({ key: `check:${str(o.id ?? o.name)}`, cells: [`check · ${str(o.name ?? o.id)}`, show(o.status ?? o.ok)], detail: flatten(c), raw: o });
  }
  for (const [k, v] of Object.entries(obj(obj(doctor).paths))) rows.push({ key: `path:${k}`, cells: [`path · ${k}`, show(v)], detail: [[k, show(v)]], raw: {} });
  return rows;
}
export const securityRows = (body: unknown): TableRow[] => {
  const o = obj(body);
  const devices = list(o, 'devices', 'paired', 'remotes');
  const head = Object.entries(o).filter(([, v]) => !Array.isArray(v)).map(([k, v]) => ({ key: `access:${k}`, cells: [k, show(v)], detail: flatten({ [k]: v }), raw: {} }));
  return [...head, ...devices.map((d) => { const x = obj(d); return row(`device:${str(x.idHash ?? x.id)}`, [`device · ${str(x.label ?? x.name ?? x.idHash ?? x.id)}`, x.lastSeenAt ?? x.pairedAt ?? x.createdAt], d); })];
};
export const localModelRows = (body: unknown): TableRow[] => list(body, 'models', 'recommendations').map((m, i) => {
  const o = obj(m);
  return row(str(o.id ?? o.model ?? o.name ?? i), [o.model ?? o.name ?? o.id, o.fit ?? o.verdict, o.size ?? o.sizeGb ?? o.parameters, o.note ?? o.reason], m, o.recommended === true ? 'done' : undefined);
});
/** One row per plugin and agent CLI: install is per agent. */
export const pluginRows = (body: unknown): TableRow[] => list(body, 'offers', 'plugins').flatMap((p) => {
  const o = obj(p);
  const agents = Array.isArray(o.agents) ? (o.agents as unknown[]).map(obj) : [{ agent: o.agent, installed: o.installed, installable: true }];
  return agents.map((a) => {
    const state = a.installed === true ? 'installed' : a.installable === false ? str(a.reason) ?? 'not offered' : 'available';
    return row(`${str(o.id)}:${str(a.agent) ?? ''}`, [o.displayName ?? o.name ?? o.id, a.agent, state, o.summary ?? o.description], { ...o, agent: a.agent, installable: a.installable !== false, installed: a.installed === true }, a.installed === true ? 'done' : undefined);
  });
});
export const knowledgeRows = (body: unknown): TableRow[] => list(body, 'results', 'hits').map((h, i) => {
  const o = obj(h);
  return row(`${str(o.path ?? o.source ?? o.id)}#${i}`, [o.path ?? o.source ?? o.title ?? o.id, o.snippet ?? o.text ?? o.excerpt], h);
});
export const recipeRows = (body: unknown): TableRow[] => list(body, 'recipes').map((r) => {
  const o = obj(r);
  return row(str(o.id), [o.title ?? o.name ?? o.id, o.summary ?? o.tagline ?? o.description], r);
});
/** Recipe plan as confirm-dialog lines: changes, then anything still missing. */
export function recipePlanLines(plan: unknown): { changes: string[]; count: number } {
  const p = obj(plan);
  const changes = (Array.isArray(p.changes) ? p.changes : []).map((x) => {
    const c = obj(x);
    if (!c.runner) return `${String(c.kind)} ${String(c.key)}`;
    const cost = obj(obj(c.to).cost);
    return `Runner: ${String(c.key)} (${cost.input === 0 && cost.output === 0 ? 'free' : 'unknown cost'} — ${String(obj(c.runner).source ?? 'no public source')})`;
  });
  const missing = (Array.isArray(p.missing) ? p.missing : []).map((x) => `missing ${String(obj(x).kind)}: ${String(obj(x).fix)}`);
  return { changes: [...changes, ...missing], count: changes.length };
}
/** A discovered item's state in words: version and sign-in for a CLI, reachability and model count for a server (ACT-40). */
function setupState(e: Record<string, unknown>): string {
  const n = Array.isArray(e.models) ? e.models.length : 0;
  const models = n > 0 ? ` · ${n} model${n === 1 ? '' : 's'}` : '';
  if (typeof e.installed === 'boolean') {
    if (!e.installed) return 'not installed';
    return `${str(e.version) ?? 'installed'}${e.signedIn === true ? ' · signed in' : e.signedIn === false ? ' · not signed in' : ''}${models}`;
  }
  if (typeof e.reachable === 'boolean') return e.reachable ? `reachable${e.authRequired === true ? ' · needs a key' : ''}${models}` : 'not reachable';
  return String(e.status ?? e.state ?? e.found ?? e.version ?? '');
}
/** The project's quality stack (OpenSpec, Graphify, Ponytail) as Setup rows: what is installed and set up here. */
export function qualityRows(body: unknown): TableRow[] {
  const q = obj(body);
  const os = obj(q.openspec); const gf = obj(q.graphify); const pt = obj(q.ponytail);
  const age = typeof gf.graphAgeMs === 'number' ? `graph ${Math.max(1, Math.round(gf.graphAgeMs / 3_600_000))}h old` : 'no graph yet — b builds it';
  return [
    row('quality:openspec', ['quality · OpenSpec', os.installed === true ? `${str(os.version) ?? 'installed'} · ${os.initialised === true ? 'set up in this project' : 'not set up — o sets it up'}` : 'not installed — i installs it'], q.openspec),
    row('quality:graphify', ['quality · Graphify', gf.installed === true ? `${str(gf.version) ?? 'installed'} · ${age}` : 'not installed — i installs it'], q.graphify),
    row('quality:ponytail', ['quality · Ponytail', `level ${str(pt.level) ?? 'off'}${pt.installed === false ? ' · not installed' : ''}`], q.ponytail),
  ];
}
export function setupRows(body: unknown): TableRow[] {
  const o = obj(body);
  const out: TableRow[] = [];
  for (const [k, v] of Object.entries(o)) {
    if (Array.isArray(v)) for (const [i, x] of v.entries()) { const e = obj(x); out.push(row(`${k}:${str(e.id ?? e.name ?? i)}`, [`${k} · ${str(e.displayName ?? e.name ?? e.id ?? i)}`, setupState(e)], x)); }
    else out.push({ key: k, cells: [k, v !== null && typeof v === 'object' ? flatten(v).map(([a, b]) => `${a}=${b}`).join(' · ') : show(v)], detail: flatten({ [k]: v }), raw: {} });
  }
  return out;
}
export function aboutRows(version: unknown, licences: unknown): TableRow[] {
  return [...kvRows(version), ...list(licences, 'licences', 'packages').map((l, i) => { const o = obj(l); return row(`lic:${str(o.name ?? i)}`, [`licence · ${str(o.name ?? o.package ?? i)}`, o.licence ?? o.license ?? o.spdx], l); })];
}

export function autoRows(body: unknown): TableRow[] {
  const on = obj(body).enabled;
  return typeof on === 'boolean' ? [row('auto-integrate', ['auto-integrate', `${on ? 'on' : 'off'} — a changes it`], { enabled: on })] : [];
}
export function autoConfirmLines(on: boolean | null): string[] {
  if (on === null) return ['It may also be integrated into ai/integration if auto-integrate is on.'];
  return on ? ['It will also be integrated into ai/integration.'] : [];
}
export function autoResult(taskId: string, body: unknown): { text: string; ok: boolean } | null {
  const a = obj(obj(body).autoIntegration);
  if (a.status === 'integrated') return { text: `approved ${taskId} · integrated ${(str(a.mergeSha) ?? '').slice(0, 8)}`, ok: true };
  if (a.status === 'refused') return { text: `approved ${taskId}, not integrated: ${str(a.message) ?? 'unknown reason'}`, ok: false };
  return null;
}
