// task-acceptance-gate: the automatic-checks card in project settings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';
import { draftsOf, minutesToMs, savedMessage, splitCommand } from '../src/project-checks.ts';

const skip = dependencyAvailable('react-dom') ? false : 'SKIP: react-dom not installed';

const saved = (over: Record<string, unknown> = {}) => ({ checks: [{ name: 'test', command: ['npm', 'test'] }], confirmedAt: null, timeoutMs: 600000, aiReview: false, ...over });

async function render(over: Record<string, unknown> = {}): Promise<string> {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ProjectChecksView } = await import('../src/project-checks.ts');
  const s = (over.saved ?? saved()) as ReturnType<typeof saved>;
  return renderToStaticMarkup(createElement(ProjectChecksView, {
    saved: s, drafts: draftsOf(s.checks), minutes: 10, aiReview: false, canWrite: true, busy: false, message: null,
    onDetect() {}, onEdit() {}, onRemove() {}, onMinutes() {}, onAiReview() {}, onSave() {},
    ...over,
  }));
}

test('pure helpers: whitespace split and minutes to milliseconds', () => {
  assert.deepEqual(splitCommand('  npm   run test '), ['npm', 'run', 'test']);
  assert.equal(minutesToMs(10), 600000);
  assert.equal(minutesToMs(0), 60000);
  assert.equal(minutesToMs(99), 3600000);
});

test('empty state tells the user to detect checks', { skip }, async () => {
  const html = await render({ saved: saved({ checks: [] }) });
  assert.match(html, /No checks yet\. Press Detect checks to find them in this project\./);
  assert.doesNotMatch(html, /Not confirmed yet/);
});

test('rows, not-confirmed and confirmed status', { skip }, async () => {
  const html = await render();
  assert.match(html, /aria-label="Command for test"/);
  assert.match(html, /value="npm test"/);
  assert.match(html, /Not confirmed yet: nothing runs until you press Save and confirm\./);
  assert.match(await render({ saved: saved({ confirmedAt: 1767225600000 }) }), /Confirmed [^<]+\./);
});

test('unsaved changes when the list differs from the saved one', { skip }, async () => {
  assert.doesNotMatch(await render(), /Unsaved changes\./);
  assert.match(await render({ drafts: [{ name: 'test', text: 'npm run test:unit' }] }), /Unsaved changes\./);
  assert.match(await render({ aiReview: true }), /Unsaved changes\./);
});

test('read-only session disables every control and says why', { skip }, async () => {
  const html = await render({ canWrite: false });
  assert.match(html, /Your session is read-only — changing checks needs operate scope\./);
  const controls = html.match(/<(input|button)\b[^>]*>/g) ?? [];
  assert.ok(controls.length >= 5);
  for (const c of controls) assert.match(c, /disabled=""/, c);
});

test('server errors are shown as alerts', { skip }, async () => {
  assert.match(await render({ message: { ok: false, text: 'bad check name' } }), /role="alert"[^>]*>bad check name/);
});

const button = (html, label) => html.match(new RegExp(`<button[^>]*>${label}</button>`))?.[0] ?? '';

test('removing every saved check offers Turn off checks', { skip }, async () => {
  const b = button(await render({ drafts: [] }), 'Turn off checks');
  assert.ok(b);
  assert.doesNotMatch(b, /disabled=""/);
  assert.equal(savedMessage([]), 'Automatic checks are off.');
  assert.equal(savedMessage(saved().checks), 'Saved.');
});

test('nothing to turn off: the save button stays disabled', { skip }, async () => {
  assert.match(button(await render({ saved: saved({ checks: [] }) }), 'Save and confirm'), /disabled=""/);
});

test('a read-only session cannot turn checks off', { skip }, async () => {
  assert.match(button(await render({ drafts: [], canWrite: false }), 'Turn off checks'), /disabled=""/);
});
