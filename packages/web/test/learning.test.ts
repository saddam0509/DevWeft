// Learning panels (M11-01, DW-021/DW-003; ADR-019/041): the web client
// reads the existing /v1/learning routes over a stubbed fetch (no network,
// no paid model), the panel renders the generated label / Git aid /
// checklist offer only when learning is on, and learning-off or 501 hides
// the panels entirely.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';
import { failedCheckIdFromEvents, gitAidsForAction, isLearningVisible } from '../src/learning.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

interface StubResponse { status: number; body: unknown }

function stubFetch(respond: (url: string, init?: RequestInit) => StubResponse, calls: Array<{ url: string; init?: RequestInit }>): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    const r = respond(url, init);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

async function withFetch<T>(respond: (url: string, init?: RequestInit) => StubResponse, fn: (calls: Array<{ url: string; init?: RequestInit }>) => Promise<T>): Promise<T> {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = stubFetch(respond, calls);
  try {
    return await fn(calls);
  } finally {
    globalThis.fetch = original;
  }
}

const AIDS_ON = {
  projectId: 'p1',
  learningOn: true,
  state: 'indexed',
  entries: [{ path: 'src/helper.ts', kind: 'code' }],
  git: [
    { action: 'push', command: 'git push', effect: 'Uploads local commits to the remote branch.' },
    { action: 'status', command: 'git status', effect: 'Shows which files changed.' },
  ],
  checklistEntryPoint: { id: 'debug-checklist', label: 'Guided debugging checklist' },
};

const EXPLANATION = { taskId: 't1', diffRef: 'checkpoint:1', model: 'acme/free-1', generatedAt: 1, text: 'Adds helper.', label: 'generated' };

test('getLearningAids reads the project aids route (scenario: Git aid on a Git action surface)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: AIDS_ON }), async (calls) => {
    const result = await mod.getLearningAids('p1');
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.learningOn, true);
      assert.equal(result.value.git[0]?.command, 'git push');
      assert.equal(result.value.checklistEntryPoint?.label, 'Guided debugging checklist');
    }
    assert.equal(calls[0]?.url, '/v1/learning/project/p1/aids');
  });
});

test('getLearningExplanations reads labelled records for the task (scenario: Explanation label on a completed task)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { taskId: 't1', label: 'generated', source: 'data', rows: [EXPLANATION], total: 1 } }), async (calls) => {
    const result = await mod.getLearningExplanations('t1');
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.value.rows.length, 1);
      assert.equal(result.value.rows[0]?.label, 'generated');
      assert.equal(result.value.rows[0]?.diffRef, 'checkpoint:1');
    }
    assert.equal(calls[0]?.url, '/v1/learning/explanations?taskId=t1&limit=100&offset=0');
  });
});

test('learning routes without a seam (501) surface as failures the views hide (scenario: Learning off omits panels)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 501, body: { error: { code: 'not-implemented', message: 'learning unavailable' } } }), async () => {
    const aids = await mod.getLearningAids('p1');
    assert.equal(aids.ok, false);
    const explanations = await mod.getLearningExplanations('t1');
    assert.equal(explanations.ok, false);
  });
});

test('postLearningExplain POSTs projectId to the explain route (design: explain only behind the existing command)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { taskId: 't1', status: 'skipped', reason: 'layer-off', detail: 'the learning layer is off' } }), async (calls) => {
    const result = await mod.postLearningExplain('t1', 'p1');
    assert.equal(result.ok, true);
    assert.equal(calls[0]?.url, '/v1/learning/tasks/t1/explain');
    assert.equal(calls[0]?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { projectId: 'p1' });
  });
});

test('visibility helpers: only learningOn aids are visible; git aids filter by action', () => {
  assert.equal(isLearningVisible({ ...AIDS_ON, learningOn: true } as never), true);
  assert.equal(isLearningVisible({ ...AIDS_ON, learningOn: false } as never), false);
  assert.equal(isLearningVisible(null), false);
  assert.equal(isLearningVisible(undefined), false);
  const push = gitAidsForAction(AIDS_ON as never, 'push');
  assert.equal(push.length, 1);
  assert.equal(push[0]?.command, 'git push');
  assert.equal(gitAidsForAction(AIDS_ON as never, 'nope').length, 0);
  assert.equal(gitAidsForAction({ ...AIDS_ON, learningOn: false } as never, 'push').length, 0);
});

test('failedCheckIdFromEvents finds the latest failed check id, else null', () => {
  const events = [
    { id: 1, kind: 'check', payload: { checkId: 'npm test', status: 'passed' } },
    { id: 2, kind: 'check', payload: { checkId: 'npm run check', status: 'failed' } },
  ] as never[];
  assert.equal(failedCheckIdFromEvents(events), 'npm run check');
  assert.equal(failedCheckIdFromEvents([] as never[]), null);
  assert.equal(failedCheckIdFromEvents([{ id: 1, kind: 'log', payload: {} }] as never[]), null);
});

async function renderPanel(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/learning-view.ts');
  return renderToStaticMarkup(React.createElement(mod.LearningPanel, props));
}

test('panel shows the generated label, task/diff link and Git aid when learning is on', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPanel({ aids: AIDS_ON, explanations: [EXPLANATION], gitAction: 'push', failedCheckId: 'npm test' });
  assert.match(html, /Learning aids/);
  assert.match(html, /generated/);
  assert.match(html, /Generated explanation for task t1 \(checkpoint:1\) by acme\/free-1/);
  assert.match(html, /Adds helper\./);
  assert.match(html, /<code>git push<\/code>/);
  assert.match(html, /Uploads local commits/);
  assert.doesNotMatch(html, /git status/);
  assert.match(html, /Guided debugging checklist/);
  assert.match(html, /npm test/);
});

test('panel shows an explicit empty state when learning is on but no explanation is stored', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPanel({ aids: AIDS_ON, explanations: [] });
  assert.match(html, /Learning aids/);
  assert.match(html, /No generated explanation/);
  assert.match(html, /git push/);
});

test('panel renders checklist steps when a full checklist is supplied (scenario: Checklist on failed check)', { skip: available ? false : SKIP_MSG }, async () => {
  const checklist = { checkId: 'npm test', title: 'Guided debugging checklist for npm test', steps: [{ text: 'Re-run the failing test file.' }] };
  const html = await renderPanel({ aids: AIDS_ON, explanations: [], failedCheckId: 'npm test', checklist });
  assert.match(html, /Guided debugging checklist for npm test/);
  assert.match(html, /Re-run the failing test file\./);
});

test('learning off or missing aids omits the panel entirely (scenario: Learning off omits panels)', { skip: available ? false : SKIP_MSG }, async () => {
  assert.equal(await renderPanel({ aids: { ...AIDS_ON, learningOn: false }, explanations: [EXPLANATION] }), '');
  assert.equal(await renderPanel({ aids: null, explanations: [EXPLANATION] }), '');
  assert.equal(await renderPanel({ aids: undefined, explanations: [] }), '');
});

test('the task sheet embeds the learning panel; without learning props it shows none', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const task = { id: 't1', projectId: 'p1', status: 'done', title: 'Ship it', attempt: 1 };
  const withLearning = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task, diff: '+x', events: [], now: Date.parse('2026-12-11T12:00:00Z'), onClose: () => undefined,
    learningAids: AIDS_ON, learningExplanations: [EXPLANATION], gitAction: 'push', failedCheckId: 'npm test',
  }));
  assert.match(withLearning, /Learning aids/);
  assert.match(withLearning, /Generated explanation for task t1/);
  assert.match(withLearning, /<code>git push<\/code>/);

  const without = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task, diff: '+x', events: [], now: Date.parse('2026-12-11T12:00:00Z'), onClose: () => undefined,
  }));
  assert.doesNotMatch(without, /Learning aids/);
  assert.doesNotMatch(without, /Generated explanation/);
});

test('malicious learning text renders inert (escaped, never raw HTML)', { skip: available ? false : SKIP_MSG }, async () => {
  const evil = { ...EXPLANATION, text: '<script>alert(1)</script>' };
  const html = await renderPanel({ aids: AIDS_ON, explanations: [evil] });
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;/);
});
