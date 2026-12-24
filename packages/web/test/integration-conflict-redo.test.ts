// integration-conflict-redo (web-ui "An integration conflict is shown where
// the person acts"): a conflicted reviewed row shows the paths with Redo on
// latest and Reject instead of Integrate; the buttons only arm a confirmation
// and the confirmation sends the command.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const SKIP = dependencyAvailable('react-dom') ? false : 'SKIP: react-dom not installed';

const NOW = Date.parse('2026-12-24T12:00:00Z');
const CONFLICTED = [{
  id: 'habit-1', projectId: 'p', status: 'reviewed', title: 'Streaks', updatedAt: NOW - 60_000,
  lastIntegrationConflict: { at: NOW - 30_000, paths: ['README.md', 'habit/cli.py'] },
}];

function props(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    pending: [], reviewed: CONFLICTED, canReviewLocally: true, confirming: null, inFlight: false,
    summaries: {}, notice: null, refusal: null, now: NOW,
    onOpenReview: () => undefined, onOpenIntegrate: () => undefined, onCancel: () => undefined,
    onConfirmReview: () => undefined, onConfirmIntegrate: () => undefined, onConfirmRequestChanges: () => undefined,
    onOpenConflict: () => undefined, onConfirmConflict: () => undefined,
    ...overrides,
  };
}

async function render(p: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/approvals-view.ts');
  return renderToStaticMarkup(React.createElement(mod.ApprovalsTable, p as never));
}

function clickAll(React: typeof import('react'), node: unknown): void {
  if (Array.isArray(node)) { node.forEach((n) => clickAll(React, n)); return; }
  if (!React.isValidElement(node)) return;
  const p = node.props as { onClick?: () => void; disabled?: boolean; children?: unknown };
  if (node.type === 'button' && !p.disabled) p.onClick?.();
  clickAll(React, p.children);
}

test('conflicted reviewed row shows the paths with Redo on latest and Reject, not Integrate', { skip: SKIP }, async () => {
  const html = await render(props());
  assert.match(html, /Conflicts with ai\/integration at README\.md, habit\/cli\.py/);
  assert.match(html, /aria-label="Redo habit-1 on latest"[^>]*>Redo on latest</);
  assert.match(html, /aria-label="Reject habit-1"[^>]*>Reject</);
  assert.doesNotMatch(html, /aria-label="Integrate into ai\/integration habit-1"/);
  assert.match(html, /class="btn btn-secondary btn-sm"[^>]*aria-label="Redo habit-1 on latest"/);
});

test('row buttons only arm the confirmation; the confirmation sends redo-on-latest', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const mod = await import('../src/approvals-view.ts');
  const calls: string[] = [];
  clickAll(React, mod.ApprovalsTable(props({
    onOpenConflict: (id: string, a: string) => calls.push(`open:${id}:${a}`),
    onConfirmConflict: () => calls.push('SENT'),
  }) as never));
  assert.deepEqual(calls, ['open:habit-1:redo-on-latest', 'open:habit-1:conflict-reject']);

  const armed = props({
    confirming: { taskId: 'habit-1', kind: 'conflict', action: 'redo-on-latest' },
    onConfirmConflict: (id: string, a: string) => calls.push(`send:${id}:${a}`),
    onCancel: () => calls.push('cancel'),
  });
  const html = await render(armed);
  assert.match(html, /Redo habit-1 on latest\? The current work is kept on a backup branch/);
  assert.match(html, /Confirm redo on latest/);
  calls.length = 0;
  clickAll(React, mod.ApprovalsTable(armed as never));
  assert.deepEqual(calls, ['send:habit-1:redo-on-latest', 'cancel']);
});

test('a reviewed row without a conflict still offers Integrate', { skip: SKIP }, async () => {
  const html = await render(props({ reviewed: [{ ...CONFLICTED[0], lastIntegrationConflict: null }] }));
  assert.match(html, /aria-label="Integrate into ai\/integration habit-1"/);
  assert.doesNotMatch(html, /Conflicts with ai\/integration/);
});

function find(React: typeof import('react'), node: unknown, match: (type: unknown, p: Record<string, unknown>) => boolean): Array<Record<string, unknown>> {
  if (Array.isArray(node)) return node.flatMap((n) => find(React, n, match));
  if (!React.isValidElement(node)) return [];
  const p = node.props as Record<string, unknown>;
  return [...(match(node.type, p) ? [p] : []), ...find(React, p.children, match)];
}

test('redo with a note: the menu item opens the note row; Confirm needs a note and sends it', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const mod = await import('../src/approvals-view.ts');
  const calls: string[] = [];
  const base = {
    reviewed: [{ ...CONFLICTED[0], id: 'habit-2', lastIntegrationConflict: null }],
    pending: [{ ...CONFLICTED[0], status: 'awaiting-review', lastIntegrationConflict: null }],
    onOpenRedo: (id: string) => calls.push(`open:${id}`),
    onConfirmRedo: (id: string, note: string) => calls.push(`send:${id}:${note}`),
  };
  const items = find(React, mod.ApprovalsTable(props(base) as never), (_t, p) => Array.isArray(p.items))
    .flatMap((p) => p.items as Array<{ label: string; onSelect: () => void }>)
    .filter((i) => i.label.startsWith('Redo on latest…'));
  assert.deepEqual(items.map((i) => i.label), ['Redo on latest… habit-1', 'Redo on latest… habit-2']);
  items[0]!.onSelect();
  assert.deepEqual(calls, ['open:habit-1']);

  for (const [taskId, note] of [['habit-1', ''], ['habit-2', 'rebuild on the package']] as const) {
    const armed = props({ ...base, confirming: { taskId, kind: 'redo', note: '' }, requestChangesNote: note });
    assert.match(await render(armed), new RegExp(`aria-label="Note for redoing ${taskId}"`));
    const confirm = find(React, mod.ApprovalsTable(armed as never), (t, p) => t === 'button' && p.children === 'Confirm redo on latest')[0]!;
    assert.equal(confirm.disabled, note === '');
    if (note) (confirm.onClick as () => void)();
  }
  assert.deepEqual(calls.slice(1), ['send:habit-2:rebuild on the package']);
});
