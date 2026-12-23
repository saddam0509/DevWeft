// Task activity timeline (web-visual-polish): event-kind families with
// an icon and colour each, relative + absolute time, actor chips,
// family filters and collapsible payload details rendered as key/value
// rows or code blocks (no raw JSON walls). JSX-free like the other view
// modules so `node --test` can server-render it. All event text is
// rendered as React text nodes (inert by construction).
import { createElement, useState, type ReactElement } from 'react';
import { AlertTriangle, Bot, CircleDot, FileText, GitMerge, ShieldCheck, type LucideIcon } from 'lucide-react';
import type { StoredEventView } from './api.ts';
import { activityTextFor } from './project-detail-model.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { CodeBlock } from './primitives-view.ts';

const h = createElement;

export type ActivityFamily = 'lifecycle' | 'review' | 'integration' | 'agent' | 'spec' | 'error';

export const ACTIVITY_FAMILIES: readonly ActivityFamily[] = ['lifecycle', 'agent', 'review', 'integration', 'spec', 'error'];

export const FAMILY_LABELS: Record<ActivityFamily, string> = {
  lifecycle: 'Lifecycle',
  agent: 'Agent',
  review: 'Review',
  integration: 'Integration',
  spec: 'Spec',
  error: 'Problems',
};

const FAMILY_ICONS: Record<ActivityFamily, LucideIcon> = {
  lifecycle: CircleDot,
  agent: Bot,
  review: ShieldCheck,
  integration: GitMerge,
  spec: FileText,
  error: AlertTriangle,
};

const FAILED_STATES = new Set(['failed', 'blocked', 'rejected', 'cancelled', 'error']);

type EventLike = Pick<StoredEventView, 'kind'> & { payload?: unknown };

/** The family an event belongs to (drives icon, colour and filter). */
export function eventFamily(event: EventLike): ActivityFamily {
  const kind = event.kind.toLowerCase();
  const p = typeof event.payload === 'object' && event.payload !== null ? event.payload as Record<string, unknown> : {};
  if (/refus|fail|error|quota|crash|timeout|reject|denied|blocked/.test(kind)) return 'error';
  if (kind === 'transition' && typeof p.to === 'string' && FAILED_STATES.has(p.to)) return 'error';
  if (/review|approv|verdict/.test(kind)) return 'review';
  if (/integrat|merge/.test(kind)) return 'integration';
  if (/attempt|agent|session|launch|exit|checkpoint|worker|transcript/.test(kind)) return 'agent';
  if (/spec|openspec|change|contract|proposal/.test(kind)) return 'spec';
  return 'lifecycle';
}

export interface PayloadRow {
  key: string;
  /** Short scalar text, or null when the value renders as a code block. */
  text: string | null;
  /** Pretty JSON / multi-line text for nested or long values. */
  code: string | null;
}

const SHORT = 120;

/** Payload as readable rows: short scalars inline, nested/long values as code. */
export function payloadRows(payload: unknown): PayloadRow[] {
  if (payload === null || payload === undefined) return [];
  if (typeof payload !== 'object') {
    const text = String(payload);
    return text === '' ? [] : [{ key: 'value', ...valueCell(text) }];
  }
  if (Array.isArray(payload)) return payload.length === 0 ? [] : [{ key: 'items', text: null, code: JSON.stringify(payload, null, 2) }];
  return Object.entries(payload as Record<string, unknown>)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([key, v]) => {
      if (typeof v === 'object') return { key, text: null, code: JSON.stringify(v, null, 2) };
      return { key, ...valueCell(String(v)) };
    });
}

function valueCell(text: string): { text: string | null; code: string | null } {
  return text.length > SHORT || text.includes('\n') ? { text: null, code: text } : { text, code: null };
}

function eventMergeSha(event: StoredEventView): string | null {
  if (typeof event.payload !== 'object' || event.payload === null) return null;
  const sha = (event.payload as Record<string, unknown>).mergeSha;
  return typeof sha === 'string' && sha !== '' ? sha : null;
}

function timeEl(createdAt: number, now: number): ReactElement {
  const abs = absoluteTime(createdAt);
  return h('time', {
    className: 'event-time',
    dateTime: abs === '' ? undefined : new Date(createdAt).toISOString(),
    title: abs || undefined,
  }, relativeTime(createdAt, now), abs ? h('span', { className: 'event-abs' }, abs) : null);
}

function EventItem({ event, now }: { event: StoredEventView; now: number }): ReactElement {
  const family = eventFamily(event);
  const Icon = FAMILY_ICONS[family];
  const human = activityTextFor(event);
  const sha = eventMergeSha(event);
  const rows = payloadRows(event.payload);
  const label = human.mono ? event.kind : human.label;
  const aria = [`${label} — ${event.actor}`, human.detail, sha ?? ''].filter((s) => s !== '').join(' ');
  return h('li', { className: `tl-item tl-${family}`, 'aria-label': aria },
    h('span', { className: 'tl-icon', 'aria-hidden': 'true' }, h(Icon as never, { size: 14 })),
    h('div', { className: 'tl-body' },
      h('div', { className: 'tl-line' },
        h('span', { className: human.mono ? 'tl-label mono' : 'tl-label' }, label),
        h('span', { className: `tl-family tl-family-${family}` }, FAMILY_LABELS[family]),
        event.actor ? h('span', { className: 'tl-actor', title: 'Actor' }, event.actor) : null,
        h('span', { className: 'event-sep', 'aria-hidden': 'true' }, ' · '),
        timeEl(event.createdAt, now)),
      human.detail !== '' || sha !== null
        ? h('p', { className: 'tl-detail' },
            human.detail !== '' ? h('span', { className: 'event-detail' }, human.detail) : null,
            sha !== null ? h('span', { className: 'event-sha mono', title: sha, 'aria-label': `Merge SHA ${sha}` }, sha.slice(0, 7)) : null)
        : null,
      rows.length === 0 ? null : h('details', { className: 'tl-payload' },
        h('summary', null, `Details (${rows.length})`),
        h('dl', { className: 'kv-list' }, rows.map((r) =>
          h('div', { key: r.key, className: r.code !== null ? 'kv-row kv-row-block' : 'kv-row' },
            h('dt', null, r.key),
            h('dd', null, r.code !== null ? h(CodeBlock, { code: r.code, language: r.code.startsWith('{') || r.code.startsWith('[') ? 'json' : 'text', label: `${r.key} value` }) : h('code', null, r.text)))))),
    ));
}

/** The task's Events section: family filters + newest-first timeline. */
export function ActivityTimeline({ events, now }: { events: readonly StoredEventView[]; now?: number | undefined }): ReactElement {
  const [filter, setFilter] = useState<ActivityFamily | 'all'>('all');
  const stamp = now ?? Date.now();
  const counts = new Map<ActivityFamily, number>();
  for (const e of events) counts.set(eventFamily(e), (counts.get(eventFamily(e)) ?? 0) + 1);
  const shown = events.filter((e) => filter === 'all' || eventFamily(e) === filter).slice().reverse();
  const chip = (id: ActivityFamily | 'all', text: string, count: number): ReactElement =>
    h('button', {
      key: id,
      type: 'button',
      className: `filter-chip tl-filter${id === 'all' ? '' : ` tl-filter-${id}`}`,
      'aria-pressed': filter === id ? 'true' : 'false',
      onClick: () => setFilter(id),
    }, text, h('span', { className: 'tab-count' }, String(count)));
  return h('section', { className: 'sheet-section activity-timeline', 'aria-labelledby': 'task-sheet-evidence' },
    h('header', { className: 'tl-head' },
      h('h3', { id: 'task-sheet-evidence' }, 'Events'),
      events.length === 0 ? null : h('div', { className: 'tl-filters', role: 'group', 'aria-label': 'Filter events by kind' },
        chip('all', 'All', events.length),
        ACTIVITY_FAMILIES.filter((f) => counts.has(f)).map((f) => chip(f, FAMILY_LABELS[f], counts.get(f) ?? 0)))),
    events.length === 0
      ? h('p', { className: 'muted-note' }, 'No events yet for this task.')
      : h('ol', { className: 'events tl-list' }, shown.map((e) => h(EventItem, { key: e.id, event: e, now: stamp }))));
}
