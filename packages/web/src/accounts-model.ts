// Accounts model (R-N02, DW-006/DW-024; ADR-018/019): pure join of
// GET /v1/accounts with GET /v1/quota by account id. Unknown quota
// stays unknown (labelled reason); the UI invents no figures, labels
// or probes. Status derives only from signedIn + stored pause/quota
// availability; account id is the label (the API has no label field).

import { absoluteTime, relativeTime } from './time.ts';
import { statusToneOf } from './status-tone.ts';

export interface AccountWire {
  id: string;
  provider: string;
  signedIn: boolean;
  signedInAt: number | null;
  pausedUntil: number | null;
  resetSource: string | null;
}

export type QuotaWireRow = {
  id: string;
  provider: string;
  signedIn: boolean;
  signedInAt: number | null;
  availability: { state: 'available' } | { state: 'limit-paused'; pausedUntil: number; resetSource: string };
  attemptsLast24h: number;
  remaining:
    | { state: 'reported'; remaining: number; unit: string; window?: string; at: number; source: string }
    | { state: 'unknown'; reason: string; detail?: string };
};

export type AccountStatusKind = 'signed-in' | 'signed-out' | 'paused' | 'unknown';

export interface AccountRow {
  id: string;
  provider: string;
  label: string;
  status: AccountStatusKind;
  signedInAt: number | null;
  pausedUntil: number | null;
  resetSource: string | null;
  quota: QuotaWireRow | null;
}

export const RESET_REASON_LABELS: Record<string, string> = {
  'no-reader': 'No quota source configured',
  'reader-null': 'Quota source reported nothing',
  'reader-timeout': 'Quota source timed out',
  'reader-error': 'Quota source error',
  'reader-malformed': 'Quota source reply was malformed',
};

export function accountRows(
  accounts: readonly AccountWire[],
  quota: readonly QuotaWireRow[],
  now: number,
): AccountRow[] {
  const byId = new Map(quota.map((q) => [q.id, q] as const));
  const rows: AccountRow[] = accounts.map((a) => {
    const q = byId.get(a.id) ?? null;
    const pausedFromQuota = q?.availability.state === 'limit-paused' ? q.availability : null;
    const pausedUntil = pausedFromQuota?.pausedUntil ?? a.pausedUntil ?? null;
    const paused = pausedUntil !== null && pausedUntil > now;
    const status: AccountStatusKind = paused ? 'paused' : a.signedIn ? 'signed-in' : 'signed-out';
    return {
      id: a.id, provider: a.provider, label: a.id, status,
      signedInAt: a.signedInAt, pausedUntil,
      resetSource: pausedFromQuota?.resetSource ?? a.resetSource ?? null,
      quota: q,
    };
  });
  for (const q of quota) {
    if (!rows.some((r) => r.id === q.id)) {
      rows.push({
        id: q.id, provider: q.provider, label: q.id, status: 'unknown',
        signedInAt: q.signedInAt, pausedUntil: null, resetSource: null, quota: q,
      });
    }
  }
  return rows;
}

export function accountStatusLabel(row: AccountRow): string {
  switch (row.status) {
    case 'signed-in': return 'Signed in';
    case 'signed-out': return 'Signed out';
    case 'paused': return row.resetSource ? `Paused — ${row.resetSource}` : 'Paused';
    default: return 'Unknown';
  }
}

export function accountToneClass(row: AccountRow): string {
  const key = row.status === 'signed-in' ? 'running' : row.status === 'paused' ? 'blocked' : row.status === 'signed-out' ? 'draft' : '';
  return `br-state-${statusToneOf(key).tone}`;
}

export interface QuotaCell {
  main: string;
  detail: string;
  tooltip: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Local-time stamp for the reset instant (browser timezone); null when unparseable. */
export function localResetLabel(epochMs: number): string {
  const d = new Date(epochMs);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    }).format(d);
  } catch {
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${d.getDate()} ${MONTHS[d.getMonth()]} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}

export function quotaCell(quota: QuotaWireRow | null, now: number): QuotaCell {
  if (quota === null) return { main: '—', detail: 'not reported', tooltip: '' };
  const avail = quota.availability;
  if (avail.state === 'limit-paused') {
    const local = localResetLabel(avail.pausedUntil);
    return {
      main: local === '' ? 'Limit paused' : `Resets ${local}`,
      detail: avail.resetSource,
      tooltip: absoluteTime(avail.pausedUntil),
    };
  }
  const rem = quota.remaining;
  if (rem.state === 'reported') {
    const window = rem.window ? ` · ${rem.window}` : '';
    return {
      main: `${rem.remaining} ${rem.unit}${window}`,
      detail: `${rem.source} · verified ${relativeTime(rem.at, now)}`,
      tooltip: absoluteTime(rem.at),
    };
  }
  return {
    main: RESET_REASON_LABELS[rem.reason] ?? 'Quota unknown',
    detail: 'not reported',
    tooltip: rem.detail ?? '',
  };
}

export const ACCOUNTS_EMPTY_MESSAGE = 'No accounts recorded yet. Add the account your runner signs in with — keys stay in Keys.';
export const ACCOUNTS_EMPTY_HINT = 'devweft accounts add <id> <provider>';
