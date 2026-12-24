// R-N02 render tests: server-rendered JSX-free views for every
// state — accounts table/quota/pause/add form, leadership section,
// history, editor confirm — including 403 "Needs local access".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';
import { classifyFailure } from '../src/failure.ts';

const available = dependencyAvailable('react-dom');
const SKIP = { skip: available ? false : 'SKIP: react-dom not installed' };
const NOW = Date.parse('2026-12-14T12:00:00Z');

async function render(file: string, name: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = (await import(file)) as Record<string, never>;
  return renderToStaticMarkup(React.createElement(mod[name] as never, props));
}

const noop = () => undefined;
const denied = classifyFailure({ kind: 'envelope', status: 403, code: 'insufficient-scope', message: 'principal may not change account state' });
const unreachable = classifyFailure({ kind: 'network' });

const ACCOUNTS_PROPS = {
  rows: null as never, failure: null as never, canWrite: true, busyId: null as never,
  notice: null as never, stale: false, now: NOW,
  onRetry: noop, onSignIn: noop, onSignOut: noop, onPause: noop, onClearPause: noop,
  onOpenPause: noop, pauseFor: null as never, addOpen: false, addFailure: null as never,
  onToggleAdd: noop, onAdd: noop,
};

test('accounts: loading, empty and unreachable states are explicit', SKIP, async () => {
  const loading = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS });
  assert.match(loading, /Loading accounts/);
  const empty = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS, rows: [] });
  assert.match(empty, /No accounts recorded/);
  assert.doesNotMatch(empty, /<code>devweft serve<\/code>/, 'no stray serve chip under the accounts empty state (R-U01b polish)');
  const failed = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS, failure: unreachable, onRetry: noop });
  assert.match(failed, /Controller unreachable/);
  assert.match(failed, /Retry/);
});

test('accounts: denied 403 reads Needs local access', SKIP, async () => {
  const html = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS, failure: denied, rows: [] });
  assert.match(html, /Needs local access/);
});

const ROW = {
  id: 'gh-acme', provider: 'github', label: 'gh-acme', status: 'signed-in' as const,
  signedInAt: NOW - 3600_000, pausedUntil: null, resetSource: null,
  quota: {
    id: 'gh-acme', provider: 'github', signedIn: true, signedInAt: NOW - 3600_000,
    availability: { state: 'available' as const }, attemptsLast24h: 3,
    remaining: { state: 'reported' as const, remaining: 42, unit: 'requests', at: NOW - 600_000, source: 'official' },
  },
};

test('accounts: signed-in row shows quota, sign-out and pause actions', SKIP, async () => {
  const html = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS, rows: [ROW] });
  assert.match(html, /gh-acme/);
  assert.match(html, /Signed in/);
  assert.match(html, /42 requests/);
  // Row actions live in the kebab (3.2): visible once the menu opens.
  assert.match(html, /aria-haspopup="menu"/);
  const open = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS, rows: [ROW], openMenuId: 'gh-acme', onToggleMenu: noop });
  assert.match(open, /Sign out/);
  assert.match(open, /Pause/);
});

test('accounts: paused row shows local reset with UTC tooltip and clear pause', SKIP, async () => {
  const paused = {
    ...ROW, id: 'gl-acme', provider: 'gitlab', status: 'paused' as const, pausedUntil: NOW + 3600_000, resetSource: 'vendor banner',
    quota: {
      ...ROW.quota, id: 'gl-acme', provider: 'gitlab',
      availability: { state: 'limit-paused' as const, pausedUntil: NOW + 3600_000, resetSource: 'vendor banner' },
      remaining: { state: 'unknown' as const, reason: 'no-reader' as const },
    },
  };
  const html = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS, rows: [paused] });
  assert.match(html, /Paused/);
  assert.match(html, /vendor banner/);
  assert.match(html, /Resets /);
  assert.match(html, /UTC/);
  const open = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS, rows: [paused], openMenuId: 'gl-acme', onToggleMenu: noop });
  assert.match(open, /Clear pause/);
});

test('accounts: add form and pause form render when open; read-only hides writes', SKIP, async () => {
  const add = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS, rows: [ROW], addOpen: true });
  assert.match(add, /Add account/);
  assert.match(add, /never takes secrets/i);
  const pause = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS, rows: [ROW], pauseFor: 'gh-acme' });
  assert.match(pause, /Pause until/);
  const ro = await render('../src/accounts-view.ts', 'AccountsView', { ...ACCOUNTS_PROPS, rows: [ROW], canWrite: false, openMenuId: 'gh-acme', onToggleMenu: noop });
  assert.doesNotMatch(ro, /Sign out/);
  assert.match(ro, /Read-only session/);
});

const LEAD = {
  projectId: 'p1', candidateIds: ['a/x/1', 'b/y/2'], minHoldMs: 300000, leaseTtlMs: 60000,
  holder: 'a/x/1', token: 7, expiry: NOW + 30_000, acquiredAt: NOW - 120_000, renewedAt: NOW - 30_000,
  history: [{ event: 'leadership.transferred', at: NOW - 120_000, fromHolder: 'c/z/3', toHolder: 'a/x/1', holder: 'a/x/1', epoch: 7, reason: 'lease-expired' }],
};

const LEAD_PROPS = {
  data: LEAD as never, failure: null as never, canWrite: true, now: NOW, projectId: 'p1',
  draft: null as never, pool: [] as string[], editing: false, confirming: false,
  saveFailure: null as never, savedNotice: null as never,
  onRetry: noop, onEdit: noop, onMove: noop, onRemove: noop, onAddCandidate: noop,
  onSave: noop, onConfirm: noop, onCancelEdit: noop, onCancelConfirm: noop,
};

test('leadership: holder, epoch, state, next candidate and history render', SKIP, async () => {
  const html = await render('../src/leadership-view.ts', 'LeadershipView', { ...LEAD_PROPS });
  assert.match(html, /a\/x\/1/);
  assert.match(html, /epoch 7/);
  assert.match(html, /Live lease/);
  assert.match(html, /b\/y\/2/);
  assert.match(html, /not reported/);
  assert.match(html, /Leadership history/);
  assert.match(html, /c\/z\/3/);
  assert.match(html, /lease-expired/);
});

test('leadership: history cells carry title full-text and clip (F4)', SKIP, async () => {
  const longHolder = 'very-long-provider/model-identifier-0123456789abcdef';
  const longFrom = 'previous-architect-with-a-really-long-name-0123456789';
  const lead = {
    ...LEAD,
    history: [{ event: 'leadership.transferred', at: NOW - 120_000, fromHolder: longFrom, toHolder: longHolder, holder: longHolder, epoch: 7, reason: 'lease-expired-and-no-eligible-successor-was-found' }],
  };
  const html = await render('../src/leadership-view.ts', 'LeadershipView', { ...LEAD_PROPS, data: lead });
  assert.match(html, new RegExp(`title="${longHolder}"`), 'Holder cell carries the full holder id as title');
  assert.match(html, new RegExp(`title="${longFrom} → ${longHolder}"`), 'From → to cell carries the full pair as title');
  assert.match(html, /title="lease-expired-and-no-eligible-successor-was-found"/, 'Reason cell carries the full reason as title');
  assert.match(html, new RegExp(longHolder), 'full text still rendered (clipping is CSS-only)');
  // CSS guard: fixed-layout cells clip instead of painting over neighbours.
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.acc-history th, \.acc-history td \{[^}]*overflow: hidden/, 'acc-history cells clip overflow');
  assert.match(css, /\.acc-history th, \.acc-history td \{[^}]*text-overflow: ellipsis/, 'acc-history cells ellipsise');
});

test('leadership: loading, denied and missing-project states', SKIP, async () => {
  const loading = await render('../src/leadership-view.ts', 'LeadershipView', { ...LEAD_PROPS, data: null });
  assert.match(loading, /Loading leadership/);
  const deniedHtml = await render('../src/leadership-view.ts', 'LeadershipView', { ...LEAD_PROPS, data: null, failure: denied });
  assert.match(deniedHtml, /Needs local access/);
  const none = await render('../src/leadership-view.ts', 'LeadershipView', { ...LEAD_PROPS, data: null, failure: null, projectId: '' });
  assert.match(none, /Select a project/);
});

test('leadership: exactly one Architect heading (architect review R-N02)', SKIP, async () => {
  const html = await render('../src/leadership-view.ts', 'LeadershipView', { ...LEAD_PROPS });
  const count = (html.match(/<h3[^>]*>Architect<\/h3>/g) ?? []).length;
  assert.equal(count, 0, 'LeadershipView carries no heading of its own — the page entry label is the one "Architect"');
  assert.doesNotMatch(html, /id="leadership-heading"/);
  // The agents page entry label supplies the single heading.
  const { AgentsView } = await import('../src/agents-view.ts').catch(() => ({ AgentsView: null }));
  if (AgentsView !== null) {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const React = (await import('react')).default;
    const page = renderToStaticMarkup(React.createElement(AgentsView as never, {
      architects: null, supervision: null, supervisionUnavailable: false,
      failure: null, now: NOW, leadership: React.createElement(
        (await import('../src/leadership-view.ts')).LeadershipView as never, LEAD_PROPS),
    }));
    assert.equal((page.match(/>Architect</g) ?? []).length >= 1, true);
    assert.equal((page.match(/<h3[^>]*>(?:[^<]*Architect[^<]*)<\/h3>/g) ?? []).length, 1);
  }
});

test('leadership: vacant row reads Vacant with reason, mono holder, no dash row', SKIP, async () => {
  const vacantLead = {
    ...LEAD, holder: null, token: null, expiry: NOW - 8 * 60_000, acquiredAt: NOW - 8 * 60_000, renewedAt: null,
    history: [
      { event: 'leadership.vacant', at: NOW - 8 * 60_000, holder: null, epoch: 0, reason: 'lease expired', fromHolder: 'a/x/1', toHolder: null },
      { event: 'leadership.acquired', at: NOW - 9 * 60_000, holder: 'a/x/1', epoch: 0, reason: 'acquired' },
    ],
  };
  const html = await render('../src/leadership-view.ts', 'LeadershipView', { ...LEAD_PROPS, data: vacantLead });
  assert.match(html, /Vacant/);
  assert.match(html, /lease expired/);
  assert.match(html, /Last acquired/);
  assert.match(html, /· expired/);
  assert.match(html, /gp-mono[^>]*>a\/x\/1</);
  assert.match(html, /<th[^>]*>Event<\/th>/);
  // The vacant row must not render as a row of dashes.
  assert.doesNotMatch(html, /<tr><td[^>]*>—<\/td>/);
});

test('leadership: editor moves with buttons and confirm names next handover', SKIP, async () => {
  const editor = await render('../src/leadership-view.ts', 'LeadershipView', {
    ...LEAD_PROPS, editing: true, draft: ['a/x/1', 'b/y/2'], pool: ['a/x/1', 'b/y/2', 'd/w/4'],
  });
  assert.match(editor, /Choose architects/);
  assert.match(editor, /Move .* up/);
  assert.match(editor, /Move .* down/);
  assert.match(editor, /d\/w\/4/);
  const confirm = await render('../src/leadership-view.ts', 'LeadershipView', {
    ...LEAD_PROPS, editing: true, confirming: true, draft: ['b/y/2', 'a/x/1'], pool: ['a/x/1', 'b/y/2'],
  });
  assert.match(confirm, /next handover/);
  const refused = await render('../src/leadership-view.ts', 'LeadershipView', {
    ...LEAD_PROPS, editing: true, draft: ['b/y/2', 'a/x/1'], pool: ['a/x/1', 'b/y/2'],
    saveFailure: { message: 'candidateIds must be unique' },
  });
  assert.match(refused, /candidateIds must be unique/);
});

test('accounts: "Add account" opens the form once — it is not opened and toggled shut in the same click (WUX-02)', SKIP, async () => {
  const { AccountsView } = await import('../src/accounts-view.ts');
  const calls: string[] = [];
  const tree = AccountsView({ ...ACCOUNTS_PROPS, rows: [], onOpenAdd: () => { calls.push('open'); }, onToggleAdd: () => { calls.push('toggle'); } } as never);
  const find = (n: unknown): { onClick: () => void } | null => {
    if (Array.isArray(n)) { for (const c of n) { const f = find(c); if (f) return f; } return null; }
    const p = (n as { type?: unknown; props?: Record<string, unknown> })?.props;
    if (!p) return null;
    const primary = p.primary as { label?: string; onClick?: () => void } | undefined;
    if (primary?.label === 'Add account' && typeof primary.onClick === 'function') return primary as never;
    return find(p.children);
  };
  const button = find(tree);
  assert.ok(button, 'an Add account button with a handler');
  button!.onClick();
  assert.deepEqual(calls, ['open']);
});

test('leadership: a slot never held reads as one sentence with the next candidate, not fields of dashes (WUX-32)', SKIP, async () => {
  const never = { ...LEAD, holder: null, token: null, epoch: null, expiry: null, acquiredAt: null, renewedAt: null, history: [] };
  const html = await render('../src/leadership-view.ts', 'LeadershipView', { ...LEAD_PROPS, data: never });
  assert.match(html, /No architect holds the lease right now\./);
  assert.doesNotMatch(html, />Epoch</);
});
