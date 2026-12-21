// Custom task templates in the web app (custom-task-templates; DW-009,
// DW-021; ADR-018): the write client over a stubbed fetch, the pure id/body
// helpers, and the dialog controls (own templates only get update/delete).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLANK_FIELDS, templateBody, templateIdFromTitle, type TaskTemplateView } from '../src/task-templates.ts';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const MINE: TaskTemplateView = { id: 'mine', title: 'Mine', description: 'My own', objective: 'O', acceptanceCriteria: 'A', version: 1, source: 'user' };
const BUILTIN: TaskTemplateView = { id: 'bugfix', title: 'Bug fix', description: 'Fix', objective: 'O', acceptanceCriteria: 'A', version: 1, source: 'bundled' };

test('templateIdFromTitle makes a slug id of at most 40 characters, or "template"', () => {
  assert.equal(templateIdFromTitle('Release Notes!'), 'release-notes');
  assert.equal(templateIdFromTitle('  '), 'template');
  assert.equal(templateIdFromTitle('x'.repeat(60)).length, 40);
});

test('templateBody: description is the first objective line; blank scopes are omitted', () => {
  const body = templateBody('mine', { ...BLANK_FIELDS, title: ' Mine ', objective: 'First line\nSecond', acceptanceCriteria: ' A ', scopeIn: ' src ' });
  assert.deepEqual(body, { id: 'mine', title: 'Mine', description: 'First line', objective: 'First line\nSecond', acceptanceCriteria: 'A', scopeIn: 'src' });
  assert.equal(templateBody('t', { ...BLANK_FIELDS, title: 'Only title' }).description, 'Only title');
});

interface Call { url: string; method?: string | undefined; body?: unknown }
async function withFetch(status: number, body: unknown, fn: (calls: Call[]) => Promise<void>): Promise<void> {
  const calls: Call[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), method: init?.method, body: init?.body === undefined ? undefined : JSON.parse(String(init.body)) });
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  try { await fn(calls); } finally { globalThis.fetch = original; }
}

test('client: create posts, update puts and delete sends DELETE on the encoded id', async () => {
  const mod = await import('../src/template-api.ts');
  await withFetch(201, { template: MINE }, async (calls) => {
    const made = await mod.createUserTemplate({ id: 'mine' });
    assert.equal(made.ok, true);
    const up = await mod.updateUserTemplate('mine', { id: 'mine' });
    assert.equal(up.ok, true);
    const gone = await mod.removeUserTemplate('a b');
    assert.equal(gone.ok, true);
    assert.deepEqual(calls.map((c) => `${c.method} ${c.url}`), ['POST /v1/task-templates', 'PUT /v1/task-templates/mine', 'DELETE /v1/task-templates/a%20b']);
  });
});

test('client: a refusal carries the server message verbatim', async () => {
  const mod = await import('../src/template-api.ts');
  await withFetch(409, { error: { code: 'conflict', message: 'template "bugfix" is bundled and read-only' } }, async () => {
    const result = await mod.removeUserTemplate('bugfix');
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.serverMessage, 'template "bugfix" is bundled and read-only');
  });
});

async function render(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/task-dialog-view.ts');
  return renderToStaticMarkup(React.createElement(mod.NewTaskDialog, props));
}

const base = {
  fields: BLANK_FIELDS, templates: [BUILTIN, MINE], templateId: '', submitting: false, error: null,
  onFieldChange: () => undefined, onTemplateChange: () => undefined, onSubmit: () => undefined, onClose: () => undefined,
};

test('dialog: Save as template shows; update and delete show only when given; own templates are marked', { skip: available ? false : SKIP_MSG }, async () => {
  const bundled = await render({ ...base, templateId: 'bugfix', onSaveTemplate: () => undefined });
  assert.match(bundled, /Save as template/);
  assert.doesNotMatch(bundled, /Update template|Delete template/);
  assert.match(bundled, /Mine — My own \(yours\)/);
  assert.doesNotMatch(bundled, /Bug fix — Fix \(yours\)/);
  const own = await render({ ...base, templateId: 'mine', onSaveTemplate: () => undefined, onUpdateTemplate: () => undefined, onDeleteTemplate: () => undefined, notice: 'Saved template mine' });
  assert.match(own, /Update template/);
  assert.match(own, /Delete template/);
  assert.match(own, /role="status"[^>]*>Saved template mine/);
});
