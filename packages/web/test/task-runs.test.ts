// task-acceptance-gate: automatic-check run records on the task Evidence tab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const skip = dependencyAvailable('react-dom') ? false : 'SKIP: react-dom not installed';

const check = (name: string, outcome: string, exitCode: number | null, tail = '') => ({ name, outcome, exitCode, ms: 1500, tail });
const runs = [
  { id: 1, passed: false, level: 'L1', failures: 1, createdAt: 1, results: [check('test', 'failed', 2, '<script>alert(1)</script>'), check('lint', 'timed-out', null), check('build', 'not-started', null)] },
  { id: 2, passed: true, level: null, failures: 0, createdAt: 2, results: [check('test', 'passed', 0)] },
];

async function render(list: unknown[]): Promise<string> {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { TaskRunsView } = await import('../src/task-runs.ts');
  return renderToStaticMarkup(createElement(TaskRunsView, { runs: list as never }));
}

test('empty state', { skip }, async () => {
  assert.match(await render([]), /No automatic checks ran for this task\./);
});

test('newest run first with the summary line', { skip }, async () => {
  const html = await render(runs);
  assert.match(html, /Run 2 · passed · no sandbox · 1\.5 s/);
  assert.match(html, /Run 1 · failed · L1 · 4\.5 s/);
  assert.ok(html.indexOf('Run 2') < html.indexOf('Run 1'));
});

test('check wording: exit code, timed out, did not start', { skip }, async () => {
  const html = await render(runs);
  assert.match(html, /test: failed \(exit 2\) · 1\.5 s/);
  assert.match(html, /lint: timed out/);
  assert.match(html, /build: did not start/);
});

test('output tails are escaped text', { skip }, async () => {
  const html = await render(runs);
  assert.match(html, /<summary>Output<\/summary><pre class="task-run-pre">&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test('model report table: percent first try and retries; empty state', { skip }, async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ModelReportView } = await import('../src/task-runs.ts');
  const html = renderToStaticMarkup(createElement(ModelReportView, { rows: [{ model: 'free/m', role: 'worker', tasks: 4, firstTryPassed: 3, avgRetries: 0.5 }] }));
  assert.match(html, /<td>free\/m<\/td><td>worker<\/td><td>4<\/td><td>75%<\/td><td>0\.5<\/td>/);
  assert.match(renderToStaticMarkup(createElement(ModelReportView, { rows: [] })), /No automatic checks have run yet\./);
});

test('AI review: advice shown as escaped text; skipped shows the reason', { skip }, async () => {
  const done = [{ ...runs[1], review: { status: 'done', model: 'devweft/coding', text: 'Concerns\n- <b>x</b>' } }];
  const html = await render(done);
  assert.match(html, /AI review \(advice only\) · devweft\/coding/);
  assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/);
  const skipped = await render([{ ...runs[1], review: { status: 'skipped', model: null, reason: 'no eligible reviewer model: free-only' } }]);
  assert.match(skipped, /AI review skipped: no eligible reviewer model: free-only/);
});
