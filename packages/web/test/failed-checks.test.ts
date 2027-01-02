// resume-after-checks-failed: failing checks under the task banner and the jump to Settings.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const skip = dependencyAvailable('react-dom') ? false : 'SKIP: react-dom not installed';

const check = (name: string, outcome: string, exitCode: number | null, tail = '') => ({ name, outcome, exitCode, ms: 1500, tail });
const run = (id: number, results: unknown[]) => ({ id, passed: false, level: 'L1', failures: id, createdAt: id, results });

async function render(runs: unknown[]): Promise<string> {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { FailedChecksView } = await import('../src/failed-checks.ts');
  return renderToStaticMarkup(createElement(FailedChecksView, { runs: runs as never }));
}

test('shows only the non-passed checks of the newest run', { skip }, async () => {
  const html = await render([
    run(1, [check('older', 'failed', 1, 'old output')]),
    run(2, [check('build', 'passed', 0, 'fine'), check('test', 'failed', 2, 'boom'), check('lint', 'timed-out', null), check('e2e', 'not-started', null)]),
  ]);
  assert.match(html, /test: failed \(exit 2\)/);
  assert.match(html, /lint: timed out/);
  assert.match(html, /e2e: did not start/);
  assert.doesNotMatch(html, /older|old output|build|fine/);
  assert.equal(html.match(/<pre/g)?.length, 1);
});

test('output tail is always visible, escaped, in a check-output block', { skip }, async () => {
  const html = await render([run(1, [check('test', 'failed', 2, '<script>x</script>')])]);
  assert.match(html, /<pre class="check-output">&lt;script&gt;x&lt;\/script&gt;<\/pre>/);
  assert.doesNotMatch(html, /<details/);
});

test('empty state when no failed check is recorded', { skip }, async () => {
  assert.match(await render([]), /No failed checks recorded for this task\./);
  assert.match(await render([run(1, [check('test', 'passed', 0)])]), /No failed checks recorded for this task\./);
});

test('FailedChecks shows a loading line before the runs arrive', { skip }, async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { FailedChecks } = await import('../src/failed-checks.ts');
  assert.match(renderToStaticMarkup(createElement(FailedChecks, { taskId: 't-1' })), /Loading failed checks…/);
});

test('scrollToChecks scrolls now and again later, only when asked', { skip }, async (t) => {
  const { scrollToChecks } = await import('../src/failed-checks.ts');
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  let calls = 0;
  const el = { scrollIntoView: () => { calls += 1; } };
  scrollToChecks(el, '#/settings/general');
  scrollToChecks(null, '#/settings/general?focus=checks');
  mock.timers.tick(5000);
  assert.equal(calls, 0);
  scrollToChecks(el, '#/settings/general?focus=checks');
  assert.equal(calls, 1);
  mock.timers.tick(5000);
  assert.equal(calls, 2);
  scrollToChecks(el, '#/settings/general?focus=checks')();
  mock.timers.tick(5000);
  assert.equal(calls, 3);
});
