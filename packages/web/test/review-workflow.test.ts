// Local review workflow, web slice (m12-review-workflow task 1.1;
// DW-003/DW-021/DW-024; ADR-019/028/041): the web client sends local
// review verdicts and local integration through the existing task
// command route (`POST /v1/tasks/:id/commands`, local scope) — never
// the disabled protected `approve-merge` route or the unhandled
// `approve-reject` route. Refusals ride along verbatim; nothing is
// sent before explicit confirmation (pinned at source level —
// main.tsx cannot be imported under node --test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

interface StubResponse {
  status: number;
  body: unknown;
}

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

function src(name: string): string {
  return readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
}

// R-N20 (R-K21 F3): the integrate response carries the merge SHA at the
// top level; the client threads it to the callers that render the
// Approvals banner and the global notice.
test('postTaskCommand threads the integrate mergeSha to the caller (R-N20, R-K21 F3)', async () => {
  const mod = await import('../src/api.ts');
  const FULL = 'a26e5d426ed3a70e8d294f21457f268f67717519';
  await withFetch(() => ({ status: 200, body: { task: { id: 't1', status: 'integrated' }, mergeSha: FULL } }), async () => {
    const result = await mod.postTaskCommand('t1', { command: 'integrate' });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.mergeSha, FULL);
  });
});

// R-N20 (R-K21 F3): both integration notices include the short merge SHA
// when the response carries one, and keep the old wording when it does not.
test('integration notices include the merge SHA in both callers (R-N20, R-K21 F3)', () => {
  const main = src('main.tsx');
  const api = src('api.ts');
  assert.match(api, /mergeSha\?: string/);
  assert.match(main, /Local integration recorded for \$\{taskId\}: \$\{result\.value\.status\}/);
  assert.match(main, /mergeSha/);
  assert.match(main, /Local integration recorded for \$\{task\.id\}: \$\{result\.value\.status\}/);
});

test('postTaskCommand records a pass review via the local command route (scenario: Human submits a local review)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { task: { id: 't1', status: 'reviewed' } } }), async (calls) => {
    const result = await mod.postTaskCommand('t1', { command: 'review', verdict: 'pass' });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.status, 'reviewed');
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, '/v1/tasks/t1/commands');
    assert.equal(calls[0]?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { command: 'review', verdict: 'pass' });
  });
});

test('postTaskCommand records a fail review via the local command route (scenario: Human submits a local review)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { task: { id: 't1', status: 'rejected' } } }), async (calls) => {
    const result = await mod.postTaskCommand('t1', { command: 'review', verdict: 'fail' });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.status, 'rejected');
    assert.equal(calls[0]?.url, '/v1/tasks/t1/commands');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { command: 'review', verdict: 'fail' });
  });
});

test('postTaskCommand integrates locally via the local command route (scenario: Eligible local integration)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { task: { id: 't1', status: 'integrated' } } }), async (calls) => {
    const result = await mod.postTaskCommand('t1', { command: 'integrate' });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.status, 'integrated');
    assert.equal(calls[0]?.url, '/v1/tasks/t1/commands');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { command: 'integrate' });
  });
});

test('postTaskCommand surfaces a server refusal verbatim and sends exactly one request (scenario: Server refusal is shown)', async () => {
  const mod = await import('../src/api.ts');
  const refusal = 'transition awaiting-review -> integrated is not declared for task t1';
  await withFetch(() => ({ status: 409, body: { error: { code: 'illegal-transition', message: refusal } } }), async (calls) => {
    const result = await mod.postTaskCommand('t1', { command: 'integrate' });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.failure.message, refusal);
    assert.equal(result.serverMessage, refusal);
    assert.equal(calls.length, 1);
  });
});

test('postTaskCommand never targets the protected approve routes (scenario: Protected merge is unavailable)', async () => {
  const api = src('api.ts');
  assert.doesNotMatch(api, /approve-merge|approve-reject|postApproval/);
  const main = src('main.tsx');
  assert.doesNotMatch(main, /postApproval|approve-merge|approve-reject/);
});

test('review controls send nothing before explicit confirmation (scenario: Human submits a local review)', () => {
  const main = src('main.tsx');
  // The task command POST happens only inside the confirm handlers,
  // never directly on a verdict/integrate opener button.
  assert.match(main, /onConfirmReview|confirmReview/);
  assert.match(main, /postTaskCommand\(taskId, \{ command: 'review', verdict \}\)/);
  assert.match(main, /postTaskCommand\(task\.id, \{ command: 'review', verdict \}\)/);
  assert.match(main, /postTaskCommand\(taskId, \{ command: 'integrate' \}\)/);
  assert.match(main, /postTaskCommand\(task\.id, \{ command: 'integrate' \}\)/);
  // R-H18: the Approvals rows live in approvals-view.ts; row openers
  // only arm the confirmation and the view never sends commands.
  assert.match(main, /onOpenReview=\{openReview\}/);
  assert.match(main, /onOpenIntegrate=\{openIntegrate\}/);
  const view = src('approvals-view.ts');
  const openers = view.match(/\(\) => props\.(?:onOpenReview|onOpenIntegrate)\([^)]*\)/g) ?? [];
  assert.ok(openers.length >= 3, 'verdict/integrate openers only arm confirmation');
  assert.doesNotMatch(view, /postTaskCommand/);
});

test('review controls require local scope and render refusals (scenario: Protected merge is unavailable)', () => {
  const main = src('main.tsx');
  const view = src('approvals-view.ts');
  assert.match(main, /scopes\.includes\('local'\)/);
  assert.match(view, /cannot review or integrate into ai\/integration \(needs local scope\)/);
  assert.match(view, /role: 'alert'/);
  // Protected merge stays fenced and is never labelled as approval of
  // the local workflow.
  assert.match(view, /integrate it into ai\/integration/);
  assert.match(view, /Nothing reaches your main branch until you press Merge into main/);
  assert.doesNotMatch(main + view, /Approval recorded for/);
});

test('local integration is labelled ai/integration, never as protected approval (scenario: Eligible local integration)', () => {
  const main = src('main.tsx') + src('approvals-view.ts');
  assert.match(main, /Integrate into ai\/integration/);
  assert.doesNotMatch(main, /Integrate locally/);
  assert.match(main, /not a protected-branch merge approval/);
});

test('both review surfaces show automatic integration', async () => {
  const main = src('main.tsx');
  assert.equal(main.match(/readAutoConfirmText\(/g)?.length, 2);
  assert.equal(main.match(/reviewResultText\(/g)?.length, 2);
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ApprovalsTable } = await import('../src/approvals-view.ts');
  const noop = () => undefined;
  const html = renderToStaticMarkup(createElement(ApprovalsTable, {
    pending: [{ id: 't1', projectId: 'p', status: 'awaiting-review', objective: 'o', updatedAt: 1 }],
    reviewed: [], canReviewLocally: true, confirming: { taskId: 't1', kind: 'review', verdict: 'pass', autoNote: ' AUTO-NOTE' },
    inFlight: false, summaries: {}, notice: null, refusal: null, now: 2,
    onOpenReview: noop, onOpenIntegrate: noop, onCancel: noop, onConfirmReview: noop, onConfirmIntegrate: noop,
  } as never));
  assert.match(html, /AUTO-NOTE/);
});
