import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  IdeationError,
  exportBrsToProject,
  DRAFT_PROMPT,
  draftPromptTurns,
  parseConversationDraft,
  parseIdeationConfig,
  policyRefusal,
  renderDraftFiles,
  requestIdeationReply,
  scaffoldOpenSpecChange,
  validateSlug,
} from './index.ts';
import { createIdeationSeam } from './seam.ts';
import { createController } from '../controller/index.ts';

function cfg(overrides: Record<string, unknown> = {}) {
  return parseIdeationConfig({
    adapter: 'http-openai',
    model: 'free-model',
    baseUrl: 'http://127.0.0.1:9999/v1',
    costClass: 'free',
    policy: 'free-only',
    ...overrides,
  });
}

test('free-only policy refuses paid and unknown-price routes and allows free', () => {
  assert.equal(policyRefusal(cfg()), null);
  assert.match(policyRefusal(cfg({ costClass: 'paid' })) ?? '', /free-only policy refuses/);
  assert.match(policyRefusal(cfg({ costClass: 'unknown' })) ?? '', /price is unknown/);
  assert.equal(policyRefusal(cfg({ costClass: 'paid', policy: 'any' })), null);
});

test('HTTP OpenAI adapter parses assistant text and refuses policy before any upstream call', async () => {
  let calls = 0;
  const fakeFetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify({ choices: [{ message: { content: 'Hello requirements' } }] }), { status: 200 });
  }) as unknown as typeof fetch;

  const ok = await requestIdeationReply(cfg(), [{ role: 'user', content: 'Build billing export' }], { fetchImpl: fakeFetch });
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.content, 'Hello requirements');
  assert.equal(calls, 1);

  const refused = await requestIdeationReply(cfg({ costClass: 'paid' }), [{ role: 'user', content: 'x' }], { fetchImpl: fakeFetch });
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.code, 'policy-refused');
  assert.equal(calls, 1, 'refusal makes zero upstream calls');
});

test('HTTP Anthropic adapter parses text blocks; native CLI uses the injected runner', async () => {
  const fakeFetch = (async () => new Response(JSON.stringify({ content: [{ type: 'text', text: 'Anthropic reply' }] }), { status: 200 })) as unknown as typeof fetch;
  const a = await requestIdeationReply(cfg({ adapter: 'http-anthropic' }), [{ role: 'user', content: 'hi' }], { fetchImpl: fakeFetch });
  assert.equal(a.ok, true);
  if (a.ok) assert.equal(a.content, 'Anthropic reply');

  const cli = await requestIdeationReply(cfg({ adapter: 'native-cli', command: 'opencode run', baseUrl: undefined }), [{ role: 'user', content: 'hi' }], {
    runCli: async (argv, prompt) => ({ ok: true, stdout: `ran ${argv.join(' ')} :: ${prompt.includes('hi') ? 'prompt-ok' : 'bad'}` }),
  });
  assert.equal(cli.ok, true);
  if (cli.ok) assert.match(cli.content, /ran opencode run --agent plan :: prompt-ok/);
});

test('ideation sessions and messages persist in the store and survive reopening', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ideation-store-'));
  const file = join(dir, 'devweft.db');
  try {
    const store: Store = openStore(file);
    const s = store.createIdeationSession({ id: 'ide_1', title: 'Idea', adapter: 'http-openai', model: 'm', baseUrl: 'http://127.0.0.1:1/v1', costClass: 'free', policy: 'free-only' });
    assert.equal(s.id, 'ide_1');
    store.addIdeationMessage('ide_1', 'user', 'hello');
    store.addIdeationMessage('ide_1', 'assistant', 'world');
    store.close();

    const reopened = openStore(file);
    const messages = reopened.listIdeationMessages('ide_1');
    assert.deepEqual(messages.map((m) => `${m.role}:${m.content}`), ['user:hello', 'assistant:world']);
    assert.equal(reopened.listIdeationSessions().length, 1);
    reopened.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('seam sendMessage persists both turns via a fake reply and refuses paid under free-only', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ideation-seam-'));
  try {
    const projectRoot = join(dir, 'repo');
    mkdirSync(join(projectRoot, 'openspec', 'changes'), { recursive: true });
    const store = openStore(join(dir, 'devweft.db'));
    store.addProject({ id: 'p1', repositoryPath: projectRoot, targetBranch: 'main' });
    const seam = createIdeationSeam({
      store,
      projectRoot: (id) => (id === 'p1' ? projectRoot : null),
      syncSpecs: () => ({ status: 'noop', changes: [], conflicts: [], orphaned: [] }),
      requestReply: async () => ({ ok: true, content: 'assistant answer' }),
    });
    const created = seam.createSession({ adapter: 'http-openai', model: 'free-model', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'free', policy: 'free-only', projectId: 'p1' });
    assert.equal(created.status, 201);
    const id = ((created.body as { session: { id: string } }).session).id;
    const sent = await seam.sendMessage(id, 'user idea');
    assert.equal(sent.status, 200);
    const messages = (sent.body as { messages: Array<{ role: string; content: string }> }).messages;
    assert.deepEqual(messages.map((m) => `${m.role}:${m.content}`), ['user:user idea', 'assistant:assistant answer']);

    // web-chat-workspace: switching route keeps the transcript; free-only refuses paid before any call.
    let calls = 0;
    const counting = createIdeationSeam({
      store,
      projectRoot: (pid) => (pid === 'p1' ? projectRoot : null),
      syncSpecs: () => ({ status: 'noop', changes: [], conflicts: [], orphaned: [] }),
      requestReply: async () => { calls += 1; return { ok: true, content: 'x' }; },
    });
    const switched = counting.updateRoute!(id, { adapter: 'native-cli', model: 'opencode', command: 'opencode run', costClass: 'free', policy: 'free-only' });
    assert.equal(switched.status, 200);
    const sw = switched.body as { session: { model: string; adapter: string; baseUrl: string | null; projectId: string | null }; messages: unknown[] };
    assert.deepEqual([sw.session.adapter, sw.session.model, sw.session.baseUrl, sw.session.projectId, sw.messages.length], ['native-cli', 'opencode', null, 'p1', 2]);
    const paidSwitch = counting.updateRoute!(id, { adapter: 'http-openai', model: 'paid', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'paid', policy: 'free-only' });
    assert.equal(paidSwitch.status, 403);
    assert.equal(calls, 0);
    assert.equal(store.getIdeationSession(id)?.model, 'opencode');
    assert.equal(counting.updateRoute!('ide_missing', { adapter: 'native-cli', model: 'x', command: 'x' }).status, 404);

    // web-chat-manage: rename validates 1–120 chars; delete removes session + messages only.
    assert.equal(seam.renameSession!(id, { title: '   ' }).status, 400);
    assert.equal(seam.renameSession!(id, { title: 'x'.repeat(121) }).status, 400);
    assert.equal(seam.renameSession!('ide_missing', { title: 'ok' }).status, 404);
    const renamed = seam.renameSession!(id, { title: '  Habit tracker ideas  ' });
    assert.equal(renamed.status, 200);
    assert.equal(store.getIdeationSession(id)?.title, 'Habit tracker ideas');
    assert.equal(store.getIdeationSession(id)?.model, 'opencode');
    const doomed = ((seam.createSession({ adapter: 'native-cli', model: 'opencode', command: 'opencode run', costClass: 'free', policy: 'free-only', projectId: 'p1' }).body as { session: { id: string } }).session).id;
    await seam.sendMessage(doomed, 'bye');
    writeFileSync(join(projectRoot, 'keep.md'), 'brs');
    assert.equal(seam.deleteSession!(doomed).status, 200);
    assert.equal(store.getIdeationSession(doomed), null);
    assert.equal(store.listIdeationMessages(doomed).length, 0);
    assert.equal(store.listIdeationMessages(id).length, 2);
    assert.equal(existsSync(join(projectRoot, 'keep.md')), true);
    assert.equal(seam.deleteSession!(doomed).status, 404);

    // Retry after a provider error must not store the user turn twice.
    let fail = true;
    const flaky = createIdeationSeam({
      store,
      projectRoot: (pid) => (pid === 'p1' ? projectRoot : null),
      syncSpecs: () => ({ status: 'noop', changes: [], conflicts: [], orphaned: [] }),
      requestReply: async () => (fail ? { ok: false, status: 502, code: 'upstream-error', message: 'down' } : { ok: true, content: 'ok now' }),
    });
    const r1 = await flaky.sendMessage(id, 'try again');
    assert.equal(r1.status, 502);
    fail = false;
    const r2 = await flaky.sendMessage(id, 'try again');
    assert.equal(r2.status, 200);
    assert.deepEqual(store.listIdeationMessages(id).slice(-2).map((m) => `${m.role}:${m.content}`), ['user:try again', 'assistant:ok now']);
    assert.equal(store.listIdeationMessages(id).length, 4);

    const refused = seam.createSession({ adapter: 'http-openai', model: 'paid-model', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'paid', policy: 'free-only' });
    assert.equal(refused.status, 403);
    assert.equal((refused.body as { error: { code: string } }).error.code, 'policy-refused');
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('exportBrs rejects traversal slugs, writes inside docs/requirements, and refuses overwrite by default', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-ideation-export-'));
  try {
    assert.throws(() => validateSlug('../../outside'), IdeationError);
    assert.throws(() => exportBrsToProject(root, '../../outside', 'x'), IdeationError);
    assert.equal(existsSync(join(root, 'docs')), false);

    const out = exportBrsToProject(root, 'billing-idea', '# BRS\ncontent\n');
    assert.equal(out.relativePath, 'docs/requirements/billing-idea.md');
    assert.match(readFileSync(out.path, 'utf8'), /# BRS/);
    assert.throws(() => exportBrsToProject(root, 'billing-idea', 'changed'), /already exists/);
    exportBrsToProject(root, 'billing-idea', 'changed', { overwrite: true });
    assert.match(readFileSync(out.path, 'utf8'), /changed/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('draftOpenSpec reports validation issues with zero syncs, and syncs once when valid', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ideation-draft-'));
  try {
    for (const name of ['bad', 'good']) mkdirSync(join(dir, name, 'openspec', 'changes'), { recursive: true });
    const store = openStore(join(dir, 'devweft.db'));
    store.addProject({ id: 'bad', repositoryPath: join(dir, 'bad'), targetBranch: 'main' });
    store.addProject({ id: 'good', repositoryPath: join(dir, 'good'), targetBranch: 'main' });

    let syncCalls = 0;
    const make = (valid: boolean) => createIdeationSeam({
      store,
      projectRoot: (id) => join(dir, id),
      syncSpecs: () => { syncCalls += 1; return { status: 'committed', changes: [], conflicts: [], orphaned: [] }; },
      validateOpenSpec: async () => (valid ? { ok: true, output: 'valid' } : { ok: false, output: 'scenario missing' }),
    });

    const bad = make(false);
    const badSession = bad.createSession({ adapter: 'http-openai', model: 'm', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'free', policy: 'free-only', projectId: 'bad' });
    const badId = (badSession.body as { session: { id: string } }).session.id;
    const badDraft = await bad.draftOpenSpec(badId, 'new-change', true);
    assert.equal(badDraft.status, 422);
    assert.equal(syncCalls, 0, 'invalid change creates zero tasks / zero syncs');
    assert.match((badDraft.body as { error: { issues: string } }).error.issues, /scenario missing/);

    const good = make(true);
    const goodSession = good.createSession({ adapter: 'http-openai', model: 'm', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'free', policy: 'free-only', projectId: 'good' });
    const goodId = (goodSession.body as { session: { id: string } }).session.id;
    const goodDraft = await good.draftOpenSpec(goodId, 'new-change', true);
    assert.equal(goodDraft.status, 200);
    assert.equal(syncCalls, 1);

    const scaffold = scaffoldOpenSpecChange({ projectRoot: join(dir, 'good'), slug: 'another-change', title: 'Another', summary: 'Do X' });
    assert.ok(existsSync(join(scaffold.dir, 'proposal.md')));
    assert.ok(existsSync(join(scaffold.dir, 'specs', 'requirements', 'spec.md')));
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('task sync links created tasks to tasks.md and updates both sides instead of a bare noop', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ideation-tasksync-'));
  const root = join(dir, 'repo');
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, { candidates: [], projects: [{ id: 'p1', trainingConsent: true }] });
  const h = { store, controller, cleanup: () => store.close() };
  try {
    mkdirSync(root, { recursive: true });
    git('init', '-q', '-b', 'main');
    writeFileSync(join(root, 'README.md'), 'hi\n');
    scaffoldOpenSpecChange({ projectRoot: root, slug: 'idea-change', title: 'Idea change', summary: 'Do X' });
    git('add', '.');
    git('commit', '-q', '-m', 'scaffold', '--author=Test <test@localhost>');
    h.store.addProject({ id: 'p1', repositoryPath: root, targetBranch: 'main' });
    const seam = createIdeationSeam({
      store: h.store,
      projectRoot: (id) => (id === 'p1' ? root : null),
      syncSpecs: (pid, change, actor) => h.controller.syncSpecs(pid, change, actor),
      createTask: (input) => h.controller.createTask(input),
      validateOpenSpec: async () => ({ ok: true, output: 'valid' }),
    });
    const session = seam.createSession({ adapter: 'http-openai', model: 'm', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'free', policy: 'free-only', projectId: 'p1' });
    const sessionId = (session.body as { session: { id: string } }).session.id;

    const first = await seam.draftOpenSpec(sessionId, 'idea-change', true);
    assert.equal(first.status, 200);
    const firstBody = first.body as {
      sync: { status: string; message?: string };
      tasks: { created: Array<{ id: string; specItemId: string }> };
    };
    assert.equal(firstBody.sync.status, 'linked');
    assert.match(firstBody.sync.message ?? '', /linked 2 created and 0 updated task\(s\)/);
    const created = firstBody.tasks.created;
    assert.deepEqual(created.map((t) => t.specItemId), ['1.1', '1.2'], 'no task asks a sandboxed worker to run openspec');
    const linked = h.store.getTask('idea-change-1-1');
    assert.equal(linked?.changeName, 'idea-change');
    assert.equal(linked?.specItemId, '1.1');
    assert.equal(linked?.title, 'Review the drafted requirements and confirm scope.');
    // Created drafts carry an objective and acceptance criteria, so they can be started.
    assert.match(linked?.objective ?? '', /OpenSpec change idea-change, tasks.md item 1.1/);
    assert.match(linked?.acceptanceCriteria ?? '', /Item 1.1 is done/);

    // A title change in tasks.md updates the linked task on the next sync.
    const tasksPath = join(root, 'openspec', 'changes', 'idea-change', 'tasks.md');
    writeFileSync(tasksPath, readFileSync(tasksPath, 'utf8').replace('Review the drafted requirements and confirm scope.', 'Review and approve scope.'), 'utf8');
    git('add', '.');
    git('commit', '-q', '-m', 'rename task', '--author=Test <test@localhost>');
    const second = await seam.draftOpenSpec(sessionId, 'idea-change', true);
    assert.equal(second.status, 200);
    assert.deepEqual((second.body as { tasks: { updated: Array<{ id: string }> } }).tasks.updated.map((t) => t.id), ['idea-change-1-1']);
    assert.equal(h.store.getTask('idea-change-1-1')?.title, 'Review and approve scope.');

    // A linked task status change commits the matching checkbox update.
    h.store.updateTaskStatus('idea-change-1-1', 'integrated');
    const third = await seam.draftOpenSpec(sessionId, 'idea-change', true);
    assert.equal(third.status, 200);
    const sync = (third.body as { sync: { status: string } }).sync;
    assert.equal(sync.status, 'committed');
    assert.match(git('show', 'ai/integration:openspec/changes/idea-change/tasks.md'), /^- \[x\] 1\.1 Review and approve scope\.$/m);
  } finally {
    h.cleanup();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a registered provider key for the session base URL is sent by reference', async () => {
  const seen: Array<string | null> = [];
  const fakeFetch = (async (_url: string, init: RequestInit) => {
    seen.push((init.headers as Record<string, string>).authorization ?? null);
    return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200 });
  }) as unknown as typeof fetch;
  const asked: string[] = [];
  const resolveApiKey = (baseUrl: string) => { asked.push(baseUrl); return baseUrl === 'http://127.0.0.1:9999/v1' ? 'test-key-1' : null; };
  await requestIdeationReply(cfg(), [{ role: 'user', content: 'hi' }], { fetchImpl: fakeFetch, resolveApiKey });
  assert.deepEqual(asked, ['http://127.0.0.1:9999/v1']);
  assert.equal(seen[0], 'Bearer test-key-1');
});

test('web-only-journey: a drafted change is committed to ai/integration and leaves the tree clean', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ideation-publish-'));
  const root = join(dir, 'repo');
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
  const store = openStore(join(dir, 'store.db'));
  try {
    mkdirSync(root, { recursive: true });
    git('init', '-q', '-b', 'main');
    writeFileSync(join(root, 'README.md'), 'hi\n');
    git('add', '.');
    git('-c', 'user.name=T', '-c', 'user.email=t@localhost', 'commit', '-q', '-m', 'init');
    store.addProject({ id: 'p1', repositoryPath: root, targetBranch: 'main' });
    let syncs = 0;
    const seam = createIdeationSeam({
      store,
      projectRoot: (id) => (id === 'p1' ? root : null),
      syncSpecs: () => { syncs += 1; return { status: 'noop', changes: [], conflicts: [], orphaned: [] }; },
      validateOpenSpec: async () => ({ ok: true, output: 'valid' }),
    });
    const made = seam.createSession({ adapter: 'http-openai', model: 'm', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'free', policy: 'free-only', projectId: 'p1' });
    const id = (made.body as { session: { id: string } }).session.id;
    assert.equal((await seam.draftOpenSpec(id, 'streaks', false)).status, 200);
    assert.equal(git('status', '--porcelain'), '', 'nothing left untracked to block the later merge');
    assert.match(git('ls-tree', '-r', '--name-only', 'ai/integration'), /openspec\/changes\/streaks\/tasks\.md/);
    // Sync after a draft-only call reads the committed change.
    assert.equal((await seam.draftOpenSpec(id, 'streaks', true)).status, 200);
    assert.equal(syncs, 1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a seeded session keeps its seed as system context for HTTP adapters, replacing the analyst prompt', async () => {
  const bodies: Array<Record<string, unknown>> = [];
  const fetchImpl = (async (_url: string, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
    return new Response(JSON.stringify({ choices: [{ message: { content: 'hi' } }], content: [{ type: 'text', text: 'hi' }] }));
  }) as typeof fetch;
  for (const adapter of ['http-openai', 'http-anthropic'] as const) {
    await requestIdeationReply(
      parseIdeationConfig({ adapter, model: 'm', baseUrl: 'http://127.0.0.1:1/v1', costClass: 'free' }),
      [{ role: 'system', content: 'SEED' }, { role: 'user', content: 'hello' }],
      { fetchImpl },
    );
  }
  assert.deepEqual(bodies[0]!.messages, [{ role: 'system', content: 'SEED' }, { role: 'user', content: 'hello' }]);
  assert.equal(bodies[1]!.system, 'SEED');
  assert.deepEqual(bodies[1]!.messages, [{ role: 'user', content: 'hello' }]);
});

test('BRS then OpenSpec draft: the BRS is committed to ai/integration so the draft is not refused for a dirty tree', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ideation-brs-'));
  const root = join(dir, 'repo');
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
  const store = openStore(join(dir, 'store.db'));
  try {
    mkdirSync(root, { recursive: true });
    git('init', '-q', '-b', 'main');
    writeFileSync(join(root, 'README.md'), 'hi\n');
    git('add', '.');
    git('-c', 'user.name=T', '-c', 'user.email=t@localhost', 'commit', '-q', '-m', 'init');
    store.addProject({ id: 'p1', repositoryPath: root, targetBranch: 'main' });
    const seam = createIdeationSeam({
      store,
      projectRoot: (id) => (id === 'p1' ? root : null),
      syncSpecs: () => ({ status: 'noop', changes: [], conflicts: [], orphaned: [] }),
      validateOpenSpec: async () => ({ ok: true, output: 'valid' }),
    });
    const made = seam.createSession({ adapter: 'http-openai', model: 'm', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'free', policy: 'free-only', projectId: 'p1' });
    const id = (made.body as { session: { id: string } }).session.id;
    const brs = seam.exportBrs(id, 'streaks', false);
    assert.equal(brs.status, 200);
    assert.equal((brs.body as { committed?: string }).committed, 'ai/integration');
    assert.equal(git('status', '--porcelain'), '', 'the BRS leaves no loose file');
    assert.match(git('ls-tree', '-r', '--name-only', 'ai/integration'), /docs\/requirements\/streaks\.md/);
    assert.equal((await seam.draftOpenSpec(id, 'streaks', false)).status, 200, 'draft after BRS is not refused');
    assert.equal(git('status', '--porcelain'), '');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

// --- draft-from-conversation ---------------------------------------------------

const GOOD_DRAFT = {
  why: 'Learners lose motivation without visible progress, so the app shows a daily streak.',
  requirements: [
    { name: 'Daily streak', text: 'The app SHALL count consecutive days with at least one finished lesson.', scenarios: [{ when: 'a lesson is finished on two consecutive days', then: 'the streak shows 2' }] },
    { name: 'Streak reset', text: 'A missed day resets the streak to zero.', scenarios: [{ when: 'a day passes with no lesson', then: 'the streak shows 0' }, { when: 'the user opens the app after the reset', then: 'a short note explains the reset' }] },
  ],
  tasks: [
    { title: 'Store finished-lesson dates', objective: 'Persist the date of each finished lesson.', acceptance: 'A unit test stores and reads back two dates.' },
    { title: 'Compute the streak', objective: 'Count consecutive days from the stored dates.', acceptance: 'Unit tests cover 0, 1 and 2-day streaks and a gap.' },
    { title: 'Show the streak', objective: 'Render the streak number on the home screen.', acceptance: 'The home screen shows the computed streak.' },
  ],
};

test('draft parser: valid JSON in prose is parsed; malformed and incomplete replies give a reason', () => {
  const ok = parseConversationDraft(`Here you go:\n${JSON.stringify(GOOD_DRAFT)}\nThanks`);
  assert.ok(ok.ok);
  assert.equal(ok.draft.requirements.length, 2);
  assert.equal(ok.draft.tasks.length, 3);
  assert.deepEqual(parseConversationDraft('no json here'), { ok: false, reason: 'the reply holds no JSON object' });
  assert.equal(parseConversationDraft('{"why": "x", oops}').ok, false);
  const oneTask = parseConversationDraft(JSON.stringify({ ...GOOD_DRAFT, tasks: GOOD_DRAFT.tasks.slice(0, 1) }));
  assert.ok(!oneTask.ok && /two complete tasks/.test(oneTask.reason));
  const noScenario = parseConversationDraft(JSON.stringify({ ...GOOD_DRAFT, requirements: [{ name: 'a', text: 'b', scenarios: [] }] }));
  assert.ok(!noScenario.ok && /no complete requirement/.test(noScenario.reason));
});

test('draft parser bounds counts and lengths, and hostile text cannot add headings, task lines or HTML', () => {
  const long = 'x'.repeat(5000);
  const many = {
    why: long,
    requirements: Array.from({ length: 20 }, (_, i) => ({ name: `R${i}\n### Requirement: injected`, text: long, scenarios: Array.from({ length: 9 }, () => ({ when: long, then: long })) })),
    tasks: Array.from({ length: 30 }, (_, i) => ({ title: `T${i}\n- [x] 9.9 pre-ticked`, objective: '<script>alert(1)</script>', acceptance: '# heading' })),
  };
  const r = parseConversationDraft(JSON.stringify(many));
  assert.ok(r.ok);
  assert.equal(r.draft.why.length, 2000);
  assert.equal(r.draft.requirements.length, 8);
  assert.equal(r.draft.requirements[0]!.scenarios.length, 4);
  assert.ok(r.draft.requirements[0]!.text.length <= 400);
  assert.ok(r.draft.requirements[0]!.scenarios[0]!.when.length <= 300);
  assert.equal(r.draft.tasks.length, 12);
  assert.equal(r.draft.requirements[0]!.name, 'R0 ### Requirement: injected', 'newlines collapse in names');
  const files = renderDraftFiles('streaks', 'Streaks', r.draft);
  assert.deepEqual(Object.keys(files).sort(), ['design.md', 'proposal.md', 'specs/requirements/spec.md', 'tasks.md']);
  const tasks = files['tasks.md']!;
  assert.equal((tasks.match(/^- \[[ xX]\] /gm) ?? []).length, 12, 'one task line per drafted task, none injected');
  assert.doesNotMatch(tasks, /^- \[x\]/m);
  assert.doesNotMatch(tasks, /(?<!\\)<script>/);
  assert.match(tasks, /\\<script>/);
  assert.doesNotMatch(tasks, /^\s*# heading/m);
  assert.equal((files['specs/requirements/spec.md']!.match(/^### Requirement:/gm) ?? []).length, 8);
  // A multi-line why keeps its paragraphs but a heading line is escaped.
  const why = parseConversationDraft(JSON.stringify({ ...GOOD_DRAFT, why: 'Line one\n## Injected\n<b>x</b>' }));
  assert.ok(why.ok);
  assert.equal(why.draft.why, 'Line one\n\\## Injected\n\\<b>x\\</b>');
  // A backslash before < cannot cancel the escape (CodeQL js/incomplete-sanitization).
  const bs = parseConversationDraft(JSON.stringify({ ...GOOD_DRAFT, why: 'a \\<b>x</b> C:\\dir' }));
  assert.ok(bs.ok);
  assert.equal(bs.draft.why, 'a \\\\\\<b>x\\</b> C:\\\\dir');
});

test('rendered draft: SHALL and an id are added when missing; the real openspec CLI accepts it with --strict', async (t) => {
  const r = parseConversationDraft(JSON.stringify(GOOD_DRAFT));
  assert.ok(r.ok);
  const files = renderDraftFiles('streaks', 'Streaks', r.draft);
  const spec = files['specs/requirements/spec.md']!;
  assert.match(spec, /^## ADDED Requirements/);
  assert.match(spec, /The system SHALL ensure that a missed day resets the streak to zero\./);
  assert.match(spec, /^#### Scenario: .+\n- \*\*WHEN\*\* .+\n- \*\*THEN\*\* /m);
  assert.match(files['tasks.md']!, /^- \[ \] 1\.2 Compute the streak\n {2}- Objective: Count consecutive days/m);
  let hasCli = true;
  try { execFileSync('openspec', ['--version'], { stdio: 'ignore' }); } catch { hasCli = false; }
  if (!hasCli) { t.skip('openspec CLI not on PATH'); return; }
  const dir = mkdtempSync(join(tmpdir(), 'devweft-draft-cli-'));
  try {
    execFileSync('git', ['init', '-q', dir]);
    mkdirSync(join(dir, 'openspec', 'specs'), { recursive: true });
    scaffoldOpenSpecChange({ projectRoot: dir, slug: 'streaks', title: 'Streaks', summary: '', draft: r.draft });
    const out = execFileSync('openspec', ['validate', 'streaks', '--strict'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    assert.match(out, /valid/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

async function draftJourney(options: { reply?: string | null; costClass?: string; valid?: (call: number) => boolean; splitSync?: boolean }) {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ideation-fromchat-'));
  const root = join(dir, 'repo');
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, { candidates: [], projects: [{ id: 'p1', trainingConsent: true }] });
  mkdirSync(root, { recursive: true });
  git('init', '-q', '-b', 'main');
  writeFileSync(join(root, 'README.md'), 'hi\n');
  git('add', '.');
  git('-c', 'user.name=T', '-c', 'user.email=t@localhost', 'commit', '-q', '-m', 'init');
  store.addProject({ id: 'p1', repositoryPath: root, targetBranch: 'main' });
  const asked: Array<{ turns: Array<{ role: string; content: string }> }> = [];
  let validations = 0;
  const seam = createIdeationSeam({
    store,
    projectRoot: (id) => (id === 'p1' ? root : null),
    syncSpecs: (pid, change, actor) => controller.syncSpecs(pid, change, actor),
    createTask: (input) => controller.createTask(input),
    requestReply: async (_config, turns) => {
      asked.push({ turns: turns.map((m) => ({ role: m.role, content: m.content })) });
      return options.reply === null ? { ok: false, code: 'upstream-error', status: 502, message: 'upstream 500: boom' } : { ok: true, content: options.reply ?? '' };
    },
    validateOpenSpec: async () => {
      validations += 1;
      return (options.valid?.(validations) ?? true) ? { ok: true, output: 'valid' } : { ok: false, output: 'Requirement must contain SHALL' };
    },
  });
  const id = 'ide_journey';
  store.createIdeationSession({ id, projectId: 'p1', title: 'Streaks', adapter: 'http-openai', model: 'm', baseUrl: 'http://127.0.0.1:9/v1', command: null, costClass: options.costClass ?? 'free', policy: 'free-only' });
  store.addIdeationMessage(id, 'user', 'I want a daily learning streak');
  store.addIdeationMessage(id, 'assistant', 'Agreed: count days, reset on a missed day.');
  // splitSync: Draft OpenSpec, then a separate Validate & Sync call — what the web and TUI do.
  const out = options.splitSync ? (await seam.draftOpenSpec(id, 'streaks', false), await seam.draftOpenSpec(id, 'streaks', true)) : await seam.draftOpenSpec(id, 'streaks', true);
  const committedTasks = (() => { try { return git('show', 'ai/integration:openspec/changes/streaks/tasks.md'); } catch { return ''; } })();
  return { out, asked, store, committedTasks, validations, cleanup: () => { store.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('draftOpenSpec drafts from the conversation and synced tasks carry the drafted objective and acceptance', async () => {
  const j = await draftJourney({ reply: JSON.stringify(GOOD_DRAFT) });
  try {
    assert.equal(j.out.status, 200);
    const body = j.out.body as { drafted: string; draftReason?: string; tasks: { created: Array<{ specItemId: string }> } };
    assert.equal(body.drafted, 'model');
    assert.equal(body.draftReason, undefined);
    assert.equal(j.asked.length, 1);
    assert.equal(j.asked[0]!.turns[0]!.content, DRAFT_PROMPT);
    assert.match(j.asked[0]!.turns[1]!.content, /USER: I want a daily learning streak/);
    assert.deepEqual(body.tasks.created.map((t) => t.specItemId), ['1.1', '1.2', '1.3']);
    assert.match(j.committedTasks, /^- \[ \] 1\.3 Show the streak$/m);
    const task = j.store.getTask('streaks-1-2');
    assert.equal(task?.title, 'Compute the streak');
    assert.match(task?.objective ?? '', /^Count consecutive days from the stored dates\./);
    assert.equal(task?.acceptanceCriteria, 'Unit tests cover 0, 1 and 2-day streaks and a gap.');
    // sequential-drafted-tasks: model-drafted tasks run in build order.
    assert.deepEqual(j.store.getTask('streaks-1-1')?.dependencies ?? [], []);
    assert.deepEqual(task?.dependencies, ['streaks-1-1']);
    assert.deepEqual(j.store.getTask('streaks-1-3')?.dependencies, ['streaks-1-2']);
  } finally {
    j.cleanup();
  }
});

test('draftOpenSpec falls back to the template with a reason: garbage reply, failed call, failed validation', async () => {
  for (const [opts, reason] of [
    [{ reply: 'Sure! Here are some thoughts about streaks.' }, /^parse: the reply holds no JSON object/],
    [{ reply: null }, /^model call failed: upstream 500: boom/],
    [{ reply: JSON.stringify(GOOD_DRAFT), valid: (n: number) => n > 1 }, /^validation: Requirement must contain SHALL/],
  ] as const) {
    const j = await draftJourney(opts);
    try {
      assert.equal(j.out.status, 200);
      const body = j.out.body as { drafted: string; draftReason: string };
      assert.equal(body.drafted, 'template');
      assert.match(body.draftReason, reason);
      assert.match(j.committedTasks, /^- \[ \] 1\.1 Review the drafted requirements and confirm scope\.$/m);
      assert.match(j.store.getTask('streaks-1-1')?.objective ?? '', /tasks.md item 1.1/);
      // A template draft keeps independent tasks.
      assert.deepEqual(j.store.getTask('streaks-1-2')?.dependencies ?? [], []);
    } finally {
      j.cleanup();
    }
  }
});

test('draftOpenSpec under free-only with a paid route sends no request and drafts the template with the policy reason', async () => {
  const j = await draftJourney({ reply: JSON.stringify(GOOD_DRAFT), costClass: 'paid' });
  try {
    assert.equal(j.asked.length, 0, 'no request is sent');
    const body = j.out.body as { drafted: string; draftReason: string };
    assert.equal(body.drafted, 'template');
    assert.match(body.draftReason, /^policy: free-only policy refuses/);
  } finally {
    j.cleanup();
  }
});

test('draft prompt keeps only the last part of a long transcript', () => {
  const turns = draftPromptTurns('T', [{ role: 'system', content: 'SEED' }, { role: 'user', content: 'a'.repeat(20_000) + 'END' }]);
  assert.equal(turns.length, 2);
  assert.ok(turns[1]!.content.length < 12_200);
  assert.match(turns[1]!.content, /END/);
  assert.doesNotMatch(turns[1]!.content, /SEED/);
});

test('drafted requirements get no invented PRD id, and task fields are stored as plain text', async () => {
  const { renderDraftFiles, parseConversationDraft, plainDraftText } = await import('./index.ts');
  const parsed = parseConversationDraft(JSON.stringify({
    why: 'w', requirements: [{ name: 'Add items', text: 'Users can add items', scenarios: [{ when: 'add runs', then: 'item saved' }] }],
    tasks: [{ title: 'a', objective: 'Use <b> and - dash', acceptance: '# done' }, { title: 'b', objective: 'o', acceptance: 'x' }],
  }));
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  const files = renderDraftFiles('s', 'T', parsed.draft);
  assert.doesNotMatch(files['specs/requirements/spec.md'] ?? '', /DW-022/);
  assert.equal(plainDraftText(parsed.draft.tasks[0]!.objective), 'Use <b> and - dash');
  assert.equal(plainDraftText(parsed.draft.tasks[0]!.acceptance), '# done');
});

test('draft text: a leading inline-code backtick is kept; a ``` fence is still escaped', async () => {
  const { draftText } = await import('./index.ts');
  assert.equal(draftText('`habit add NAME` succeeds', 200, true), '`habit add NAME` succeeds');
  assert.equal(draftText('```js', 200, true), '\\```js');
  assert.equal(draftText('~~~', 200, true), '\\~~~');
});

test('chat CLI runs read-only in the project folder: opencode gets --agent plan unless named; cwd is the project root', async () => {
  const { chatArgv, requestIdeationReply } = await import('./index.ts');
  assert.deepEqual(chatArgv('opencode run --model m'), ['opencode', 'run', '--model', 'm', '--agent', 'plan']);
  assert.deepEqual(chatArgv('opencode run --agent build'), ['opencode', 'run', '--agent', 'build']);
  assert.deepEqual(chatArgv('claude -p'), ['claude', '-p']);
  let seen: string | undefined;
  const res = await requestIdeationReply(
    { adapter: 'native-cli', model: 'm', baseUrl: null, command: 'opencode run', costClass: 'free', policy: 'free-only', projectId: 'p', title: 't', cwd: '/repo/p' },
    [{ role: 'user', content: 'hi' }],
    { runCli: async (_argv, _prompt, _signal, cwd) => { seen = cwd; return { ok: true, stdout: 'ok' }; } },
  );
  assert.equal(res.ok, true);
  assert.equal(seen, '/repo/p');
});

test('CLI failure text shown to a person drops terminal escapes and control characters', async () => {
  const { plainCliText } = await import('./index.ts');
  assert.equal(plainCliText('\u001b[0m\u001b[1m> build\u001b[0m · free\n\nline two\u0007'), '> build · free line two');
  assert.ok(plainCliText('x'.repeat(1000)).length <= 300);
});

test('draft prompt asks only for tasks that change files (review refuses an empty diff)', () => {
  assert.match(DRAFT_PROMPT, /Every task must change files/);
});

test('a later Validate & Sync reads the drafted Objective/Acceptance back from tasks.md and chains build order', async () => {
  const { draftTasksFromText } = await import('./index.ts');
  const text = '# Tasks: x\n\n- [ ] 1.1 Scaffold\n  - Objective: Create the module.\n  - Acceptance: It imports.\n- [x] 1.2 Add command\n  - Objective: Handle add.\n  - Acceptance: \\`add\\` works.\n- [ ] 1.3 Template line without details\n';
  const m = draftTasksFromText(text);
  assert.deepEqual([...m.keys()], ['1.1', '1.2']);
  assert.equal(m.get('1.2')!.objective, 'Handle add.');
  assert.equal(draftTasksFromText('- [ ] 1.1 Review the drafted requirements and confirm scope.\n').size, 0, 'template tasks carry no drafted details');
});

test('draft, then a separate Validate & Sync (the web/TUI flow): tasks keep the drafted contract and build order', async () => {
  const j = await draftJourney({ reply: JSON.stringify(GOOD_DRAFT), splitSync: true });
  try {
    assert.equal(j.out.status, 200);
    const task = j.store.getTask('streaks-1-2');
    assert.match(task?.objective ?? '', /^Count consecutive days from the stored dates\./);
    assert.equal(task?.acceptanceCriteria, 'Unit tests cover 0, 1 and 2-day streaks and a gap.');
    assert.deepEqual(task?.dependencies, ['streaks-1-1']);
    assert.deepEqual(j.store.getTask('streaks-1-3')?.dependencies, ['streaks-1-2']);
  } finally {
    j.cleanup();
  }
});

test('spec-panel-fixes: own change folder does not block the BRS commit, an unrelated dirty file does, and draft overwrite replaces an existing change', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-ideation-own-'));
  const root = join(dir, 'repo');
  const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
  const store = openStore(join(dir, 'store.db'));
  try {
    mkdirSync(root, { recursive: true });
    git('init', '-q', '-b', 'main');
    writeFileSync(join(root, 'README.md'), 'hi\n');
    git('add', '.');
    git('commit', '-q', '-m', 'init', '--author=Test <test@localhost>');
    store.addProject({ id: 'p1', repositoryPath: root, targetBranch: 'main' });
    const seam = createIdeationSeam({
      store,
      projectRoot: (id) => (id === 'p1' ? root : null),
      syncSpecs: () => ({ status: 'committed', changes: [], conflicts: [], orphaned: [] }),
      validateOpenSpec: async () => ({ ok: true, output: 'valid' }),
    });
    const session = seam.createSession({ adapter: 'http-openai', model: 'm', baseUrl: 'http://127.0.0.1:9/v1', costClass: 'free', policy: 'free-only', projectId: 'p1' });
    const id = (session.body as { session: { id: string } }).session.id;

    // DevWeft's own uncommitted draft for this chat is not "unrelated".
    scaffoldOpenSpecChange({ projectRoot: root, slug: 'my-idea', title: 'My idea', summary: 'Do X' });
    const brs = seam.exportBrs(id, 'my-idea', false);
    assert.equal(brs.status, 200, JSON.stringify(brs.body));

    // A truly unrelated dirty file still refuses, naming the file.
    writeFileSync(join(root, 'stray.txt'), 'x\n');
    const refused = seam.exportBrs(id, 'my-idea', true);
    assert.equal(refused.status, 409);
    assert.match((refused.body as { error: { message: string } }).error.message, /stray\.txt/);
    rmSync(join(root, 'stray.txt'));

    // Draft when the change exists: 409 with a way forward, then overwrite replaces it.
    const exists = await seam.draftOpenSpec(id, 'my-idea', false);
    assert.equal(exists.status, 409);
    assert.match((exists.body as { error: { message: string } }).error.message, /Overwrite existing/);
    const before = git('rev-parse', 'ai/integration');
    const replaced = await seam.draftOpenSpec(id, 'my-idea', false, true);
    assert.equal(replaced.status, 200, JSON.stringify(replaced.body));
    assert.notEqual(git('rev-parse', 'ai/integration'), before, 'the redraft is committed');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
