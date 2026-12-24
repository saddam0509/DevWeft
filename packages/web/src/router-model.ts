// Free router page view-model (free-model-router, task 7.1): pure row
// building over the controller's router sources API. Status words, consent
// text, limit/usage strings and order list ops. No I/O — the container
// fetches, the view renders, tests pin the copy. React-free and DOM-free.

export type RouterSourceStatus =
  | 'ready'
  | 'off'
  | 'needs-key'
  | 'needs-consent'
  | 'cooling'
  | 'locked'
  | 'unreachable';

export interface RouterSourceApi {
  id: string;
  label: string;
  tier: 'builtin' | 'upstream' | 'low-trust' | 'local';
  auth: 'none' | 'bearer-key' | 'account-and-token' | 'oauth-pkce' | 'upstream-key';
  enabled: boolean;
  connected: boolean;
  status: RouterSourceStatus;
  consentNeeded: boolean;
  consented: boolean;
  consentReasons: string[];
  terms: string;
  warning: string | null;
  limitsNote: string;
  verifiedOn: string | null;
  limits: { rpd: number | null; tpd: number | null };
  usageToday: { requests: number; tokens: number };
  priority: number | null;
  coolingUntil: number | null;
  lockReason: string | null;
  modelCount: number | null;
  signupUrl: string | null;
  keyUrl: string | null;
  docsUrl: string;
}

export interface RouterSourcesApi {
  mode: 'auto' | 'manual';
  sources: RouterSourceApi[];
  snapshotDate: string;
}

export interface RouterSourceRow {
  id: string;
  label: string;
  tierLabel: string;
  statusLabel: string;
  statusTone: 'ok' | 'warn' | 'bad' | 'muted';
  actionLabel: string | null;
  action: 'enable' | 'connect' | 'consent' | 'reconnect' | 'retry' | null;
  usageText: string;
  usageShare: number | null;
  limitsNote: string;
  verifiedText: string;
  warning: string | null;
  consentReasons: string[];
  priority: number | null;
  links: Array<{ label: string; href: string }>;
}

const numberFormat = new Intl.NumberFormat('en-US');

function formatNumber(n: number): string {
  return numberFormat.format(n);
}

function tierLabel(tier: RouterSourceApi['tier']): string {
  switch (tier) {
    case 'builtin': return 'Free provider';
    case 'upstream': return 'Your gateway';
    case 'low-trust': return 'Low-trust (opt-in)';
    case 'local': return 'On this computer';
  }
}

/** Status → badge copy + action. Never shows internal ids to people. */
function statusCopy(source: RouterSourceApi, now: number): {
  statusLabel: string;
  statusTone: 'ok' | 'warn' | 'bad' | 'muted';
  action: RouterSourceRow['action'];
  actionLabel: string | null;
} {
  switch (source.status) {
    case 'ready':
      return { statusLabel: 'Ready', statusTone: 'ok', action: null, actionLabel: null };
    case 'off':
      return { statusLabel: 'Off', statusTone: 'muted', action: 'enable', actionLabel: 'Turn on' };
    case 'needs-key':
      return {
        statusLabel: 'Needs a key',
        statusTone: 'warn',
        action: 'connect',
        actionLabel: source.auth === 'oauth-pkce' ? 'Sign in with OpenRouter' : 'Add key',
      };
    case 'needs-consent':
      return { statusLabel: 'Needs your OK', statusTone: 'warn', action: 'consent', actionLabel: 'Review terms' };
    case 'cooling':
      return {
        statusLabel: cooldownText(source.coolingUntil, now) ?? 'Cooling down',
        statusTone: 'warn',
        action: null,
        actionLabel: null,
      };
    case 'locked':
      return {
        statusLabel:
          source.lockReason === 'auth' ? 'Key rejected' : source.lockReason === 'region' ? 'Not available in your region' : 'Locked',
        statusTone: 'bad',
        action: 'reconnect',
        actionLabel: 'Reconnect',
      };
    case 'unreachable':
      return { statusLabel: 'Not running', statusTone: 'bad', action: 'retry', actionLabel: 'Check again' };
  }
}

function usageText(source: RouterSourceApi): string {
  const { requests, tokens } = source.usageToday;
  const { rpd, tpd } = source.limits;
  if (rpd !== null) return `${formatNumber(requests)} of ${formatNumber(rpd)} requests today`;
  if (tpd !== null) return `${formatNumber(tokens)} of ${formatNumber(tpd)} tokens today`;
  return `${formatNumber(requests)} requests today`;
}

function clampShare(value: number, limit: number): number {
  if (!Number.isFinite(limit) || limit <= 0) return value > 0 ? 1 : 0;
  return Math.min(1, Math.max(0, value / limit));
}

function usageShare(source: RouterSourceApi): number | null {
  const { requests, tokens } = source.usageToday;
  const { rpd, tpd } = source.limits;
  if (rpd !== null) return clampShare(requests, rpd);
  if (tpd !== null) return clampShare(tokens, tpd);
  return null;
}

function verifiedText(verifiedOn: string | null): string {
  return verifiedOn !== null ? `Limits checked ${verifiedOn}` : 'Limits not yet checked';
}

function linksOf(source: RouterSourceApi): Array<{ label: string; href: string }> {
  const out: Array<{ label: string; href: string }> = [];
  const seen = new Set<string>();
  for (const entry of [
    { label: 'Create account', href: source.signupUrl },
    { label: 'Get key', href: source.keyUrl },
    { label: 'Docs', href: source.docsUrl },
  ]) {
    const href = entry.href as string | null;
    if (href === null || seen.has(href)) continue;
    seen.add(href);
    out.push({ label: entry.label, href });
  }
  return out;
}

export function routerRows(api: RouterSourcesApi, now: number): RouterSourceRow[] {
  const ordered = api.mode === 'manual' ? manualOrderFrom(api) : api.sources.map((s) => s.id);
  const byId = new Map(api.sources.map((s) => [s.id, s]));
  return ordered.map((id) => {
    const source = byId.get(id)!;
    const copy = statusCopy(source, now);
    return {
      id: source.id,
      label: source.label,
      tierLabel: tierLabel(source.tier),
      statusLabel: copy.statusLabel,
      statusTone: copy.statusTone,
      actionLabel: copy.actionLabel,
      action: copy.action,
      usageText: usageText(source),
      usageShare: usageShare(source),
      limitsNote: source.limitsNote,
      verifiedText: verifiedText(source.verifiedOn),
      warning: source.warning,
      consentReasons: [...source.consentReasons],
      priority: source.priority,
      links: linksOf(source),
    };
  });
}

/** Sources with a priority first (ascending), then the rest in API order. */
export function manualOrderFrom(api: RouterSourcesApi): string[] {
  const prioritized = api.sources.filter((s) => s.priority !== null).sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
  const rest = api.sources.filter((s) => s.priority === null);
  return [...prioritized.map((s) => s.id), ...rest.map((s) => s.id)];
}

/** Pure reorder of `order`, moving `id` by `delta`, clamped at ends.
 *  Unknown id returns a copy of the same array. */
export function moveSource(order: string[], id: string, delta: -1 | 1): string[] {
  const index = order.indexOf(id);
  if (index === -1) return [...order];
  const target = Math.min(Math.max(0, index + delta), order.length - 1);
  if (target === index) return [...order];
  const copy = [...order];
  copy.splice(index, 1);
  copy.splice(target, 0, id);
  return copy;
}

/** "Back in 45 s" / "Back in 3 min" / "Back in 2 h"; null when not cooling. */
export function cooldownText(coolingUntil: number | null, now: number): string | null {
  if (coolingUntil === null) return null;
  const diffMs = coolingUntil - now;
  if (diffMs <= 0) return null;
  const seconds = diffMs / 1000;
  if (seconds < 60) return `Back in ${Math.max(1, Math.round(seconds))} s`;
  const minutes = seconds / 60;
  if (minutes < 60) return `Back in ${Math.max(1, Math.round(minutes))} min`;
  return `Back in ${Math.max(1, Math.round(minutes / 60))} h`;
}
