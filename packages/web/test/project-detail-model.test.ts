// R-N03 project-detail model (DW-004/DW-014/DW-015; ADR-018/019/028):
// pure payload builders, push-preview derivation with refusals, scope
// disable reasons, onboarding bodies and the typed removal confirm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REMOTE_SCOPES,
  SCOPE_LABELS,
  actionDisabledReason,
  activityTextFor,
  connectBody,
  githubOutcomeMessage,
  manualOnboardingNote,
  onboardingBody,
  parseRemote,
  pushOutcomeMessage,
  pushPreviewRows,
  recentActivityModel,
  removeConfirmMatches,
  scopesBody,
  taskBranchOf,
  type RemoteView,
  type StoredEventLike,
} from '../src/project-detail-model.ts';

const remote: RemoteView = {
  projectId: 'alpha',
  url: '/tmp/opencode/bare.git',
  scopes: ['push-task', 'read-issues'],
  auth: 'ssh-agent',
  keychainRef: null,
  createdAt: 1,
  updatedAt: 2,
};

test('REMOTE_SCOPES mirrors the controller set with human labels', () => {
  assert.deepEqual([...REMOTE_SCOPES], ['push-task', 'push-ai', 'open-pr', 'read-issues', 'comment-issues']);
  assert.equal(SCOPE_LABELS['push-task'], 'Push task branches');
  assert.equal(SCOPE_LABELS['read-issues'], 'Read GitHub issues');
});

test('parseRemote accepts the serialized shape and rejects malformed bodies', () => {
  assert.deepEqual(parseRemote({ remote }), remote);
  assert.equal(parseRemote(null), null);
  assert.equal(parseRemote({}), null);
  assert.equal(parseRemote({ remote: { projectId: '' } }), null);
  assert.equal(parseRemote({ remote: { ...remote, scopes: 'push-task' } }), null);
  assert.equal(parseRemote({ remote: { ...remote, url: 42 } }), null);
});

test('connectBody trims and carries only url/scopes/auth ', () => {
  assert.deepEqual(
    connectBody({ projectId: ' alpha ', url: ' https://example.test/r.git ', scopes: ['push-task'], authMethod: 'gh' }),
    { projectId: 'alpha', url: 'https://example.test/r.git', scopes: ['push-task'], authMethod: 'gh' },
  );
  // No credential-shaped field ever rides along.
  const body = connectBody({ projectId: 'alpha', url: '/b.git', scopes: [], authMethod: 'gh' });
  assert.deepEqual(Object.keys(body).sort(), ['authMethod', 'projectId', 'scopes', 'url']);
});

test('scopesBody carries the exact approved set for the scopes command', () => {
  assert.deepEqual(scopesBody(['push-ai']), { command: 'scopes', scopes: ['push-ai'] });
});

test('pushOutcomeMessage maps refusals and failures to controller text', () => {
  assert.match(pushOutcomeMessage({ ok: false, reason: 'scope-missing' }), /push-task scope/);
  assert.match(pushOutcomeMessage({ ok: false, reason: 'protected-branch' }), /protected/);
  assert.match(pushOutcomeMessage({ ok: false, reason: 'no-remote' }), /No remote/);
  assert.match(pushOutcomeMessage({ ok: false, kind: 'network', detail: 'boom' }), /boom/);
  assert.match(pushOutcomeMessage({ ok: true, ref: 'task/a-x', commit: 'abc1234' }), /task\/a-x/);
});

test('githubOutcomeMessage never echoes a token and names refusals', () => {
  assert.match(githubOutcomeMessage({ ok: false, reason: 'scope-missing' }), /scope/);
  assert.match(githubOutcomeMessage({ ok: false, reason: 'gh-failed', detail: 'gh: not logged in' }), /not logged in/);
  assert.match(githubOutcomeMessage({ ok: true, url: 'https://github.test/pr/1' }), /pr\/1/);
});

test('pushPreviewRows derives task branches, integration gate and refusals', () => {
  const tasks = [
    { id: 't1', branch: 'task/t1-alpha' },
    { id: 't2', branch: 'TASK/BAD' },
    { id: 't3', branch: null },
    { id: 't4', branch: 'task/t1-alpha' },
    { id: 't5', branch: 'main' },
  ];
  const rows = pushPreviewRows({ tasks, remote, repositoryPath: '/repo' });
  assert.deepEqual(rows.map((r) => r.branch), ['task/t1-alpha']);
  assert.equal(rows[0]?.target, '/tmp/opencode/bare.git');
  assert.equal(rows[0]?.requiredScope, 'push-task');
  assert.equal(rows[0]?.refused, null);
  // Without the push-task scope the same branch is a disabled refusal row.
  const noScope = pushPreviewRows({ tasks, remote: { ...remote, scopes: [] }, repositoryPath: '/repo' });
  assert.match(noScope[0]?.refused ?? '', /push-task/);
  // ai/integration appears only with the push-ai scope.
  const withAi = pushPreviewRows({ tasks: [], remote: { ...remote, scopes: ['push-ai'] }, repositoryPath: '/repo' });
  assert.deepEqual(withAi.map((r) => r.branch), ['ai/integration']);
  assert.equal(withAi[0]?.requiredScope, 'push-ai');
  const noRemote = pushPreviewRows({ tasks, remote: null, repositoryPath: '/repo' });
  assert.equal(noRemote.length, 0);
});

test('taskBranchOf keeps only the controller task-branch shape', () => {
  assert.equal(taskBranchOf('task/r-n03-webui-x'), 'task/r-n03-webui-x');
  assert.equal(taskBranchOf('refs/heads/task/r-n03-webui-x'), 'task/r-n03-webui-x');
  assert.equal(taskBranchOf('main'), null);
  assert.equal(taskBranchOf('task/a..b'), null);
  assert.equal(taskBranchOf(null), null);
  assert.equal(taskBranchOf(undefined), null);
});

test('actionDisabledReason gates on local scope, then remote scopes', () => {
  assert.match(actionDisabledReason({ sessionScopes: [], action: 'push' }) ?? '', /local scope/);
  assert.match(actionDisabledReason({ sessionScopes: ['local'], action: 'push' }) ?? '', /Connect a remote first/);
  assert.equal(actionDisabledReason({ sessionScopes: ['local'], action: 'push', remote }), null);
  assert.equal(actionDisabledReason({ sessionScopes: ['local'], action: 'read-issues', remote }), null);
  assert.match(
    actionDisabledReason({ sessionScopes: ['local'], action: 'read-issues', remote: { ...remote, scopes: [] } }) ?? '',
    /read-issues|Read GitHub issues/,
  );
});

test('onboardingBody builds scan/import/skip bodies per DW-015', () => {
  assert.deepEqual(onboardingBody({ choice: 'analyse' }), { choice: 'analyse' });
  assert.deepEqual(onboardingBody({ choice: 'skip' }), { choice: 'skip' });
  assert.deepEqual(onboardingBody({ choice: 'import', source: 'openspec' }), { choice: 'import', source: 'openspec' });
  assert.deepEqual(
    onboardingBody({ choice: 'import', source: 'markdown', path: ' docs/specs ' }),
    { choice: 'import', source: 'markdown', path: 'docs/specs' },
  );
});

test('manualOnboardingNote explains the server-only manual choice', () => {
  assert.match(manualOnboardingNote(), /devweft onboard --project <id> manual/);
});

test('removeConfirmMatches requires the exact project name', () => {
  assert.equal(removeConfirmMatches('alpha', 'alpha'), true);
  assert.equal(removeConfirmMatches('alpha', 'Alpha'), false);
  assert.equal(removeConfirmMatches('alpha', ' alpha '), false);
  assert.equal(removeConfirmMatches('alpha', ''), false);
});

test('recentActivityModel filters to the project, newest first, capped', () => {
  const ev = (id: number, projectId: string | null, kind: string, createdAt: number, payload: unknown = {}): StoredEventLike =>
    ({ id, projectId, kind, actor: 'remote', payload, createdAt });
  const events = [
    ev(1, 'alpha', 'remote.connected', 100, { url: '/b.git', scopes: 'push-task' }),
    ev(2, 'beta', 'remote.push', 200),
    ev(3, 'alpha', 'task.created', 300, { ref: 'task/t1-x' }),
    ev(4, null, 'system.boot', 400),
  ];
  const rows = recentActivityModel(events, 'alpha', 8);
  assert.deepEqual(rows.map((r) => r.kind), ['task.created', 'remote.connected']);
  // Unknown kinds keep the raw kind as a mono label with the payload detail.
  assert.equal(rows[0]?.label, 'task.created');
  assert.equal(rows[0]?.mono, true);
  assert.match(rows[0]?.detail ?? '', /task\/t1-x/);
  assert.equal(recentActivityModel([], 'alpha', 8).length, 0);
});

test('activityTextFor maps known kinds to human labels (R-N03 review)', () => {
  const ev = (kind: string, payload: unknown = {}, taskId: string | null = null): StoredEventLike =>
    ({ id: 1, projectId: 'alpha', taskId, kind, actor: 'ui', payload, createdAt: 1 });
  assert.deepEqual(activityTextFor(ev('remote.connected', { url: '/b.git' })),
    { label: 'Remote connected', detail: '/b.git', mono: false });
  assert.deepEqual(activityTextFor(ev('onboarding-choice', { choice: 'skip' })),
    { label: 'Onboarding: skip', detail: '', mono: false });
  assert.deepEqual(activityTextFor(ev('operator-note', { text: 'hi' })),
    { label: 'Note added', detail: '', mono: false });
  assert.deepEqual(activityTextFor(ev('task-command', { command: 'request-changes', reason: 'ignore future dates' }, 't1')),
    { label: 'Changes requested', detail: 't1 · ignore future dates', mono: false });
  assert.deepEqual(activityTextFor(ev('transition', { from: 'ready', to: 'running' }, 't1')),
    { label: 't1 ready → running', detail: '', mono: false });
  assert.deepEqual(activityTextFor(ev('review-recorded', { verdict: 'approve' }, 't1')),
    { label: 'Review recorded', detail: 't1 approve', mono: false });
  // R-N15: integration events show the short merge SHA and branches.
  assert.deepEqual(activityTextFor(ev('integration-recorded',
    { mergeSha: 'abcdef1234567890', targetBranch: 'ai/integration', taskBranch: 'task/t1-x' }, 't1')),
    { label: 'Integrated', detail: 't1 abcdef1 ai/integration task/t1-x', mono: false });
  assert.deepEqual(activityTextFor(ev('session-killed', {}, 't1')),
    { label: 'Agent session stopped', detail: '', mono: false });
  // Unknown kinds fall back to the raw kind, rendered mono by the view.
  assert.deepEqual(activityTextFor(ev('task.created', { ref: 'task/t1-x' })),
    { label: 'task.created', detail: 'task/t1-x', mono: true });
  // A transition without task/from/to cannot be humanised: raw kind, mono.
  assert.deepEqual(activityTextFor(ev('transition', {})),
    { label: 'transition', detail: '', mono: true });
});

test('activityTextFor words queue-blocker and spec-linked (2026-12-24)', () => {
  const ev = (kind: string, payload: unknown = {}): StoredEventLike => ({ id: 1, projectId: 'alpha', taskId: null, kind, actor: 'ui', payload, createdAt: 1 });
  assert.deepEqual(activityTextFor(ev('queue-blocker', { classification: 'unresolved-dependencies', dependencies: [{ id: 't0', status: 'running' }] })), { label: 'Not scheduled', detail: 'Waits for t0 (running)', mono: false });
  assert.deepEqual(activityTextFor(ev('queue-blocker', { classification: 'owner-only', action: 'Mark the draft ready' })), { label: 'Not scheduled', detail: 'Mark the draft ready', mono: false });
  assert.deepEqual(activityTextFor(ev('spec-linked', { changeName: 'habit-streaks', specItemId: '1.3' })), { label: 'Linked to spec', detail: 'habit-streaks · 1.3', mono: false });
});

test('automatic integration activity labels', () => {
  const ev = (kind: string, payload: unknown): StoredEventLike => ({ id: 1, projectId: 'alpha', taskId: 't1', kind, actor: 'auto-integrate', payload, createdAt: 1 });
  assert.equal(activityTextFor(ev('integration-recorded', { trigger: 'auto', mergeSha: 'abcdef1234' })).label, 'Integrated automatically');
  assert.equal(activityTextFor(ev('auto-integrate-changed', { enabled: true })).label, 'Automatic integration turned on');
  assert.equal(activityTextFor(ev('auto-integrate-changed', { enabled: false })).label, 'Automatic integration turned off');
});

test('git-remote-fixes: selection, comments, auth pairing and branch list', async () => {
  const m = await import('../src/project-detail-model.ts');
  const rows = m.pushPreviewRows({ tasks: [{ id: 'a', branch: 'task/a-x' }, { id: 'b', branch: 'task/b-x' }], remote, repositoryPath: '/r' });
  assert.deepEqual(m.branchesToPush(rows, []), []);
  assert.deepEqual(m.branchesToPush(rows, ['task/b-x']), ['task/b-x']);
  assert.deepEqual(m.branchesToPush(rows.map((r) => ({ ...r, refused: 'no' })), ['task/b-x']), []);
  assert.deepEqual(m.commentRequest({ branch: '', issue: '#7', comment: ' hi ' }), { op: 'comment-issues', issue: 7, body: 'hi' });
  assert.equal(m.commentRequest({ branch: '', issue: '0', comment: 'hi' }), null);
  assert.equal(m.commentRequest({ branch: '', issue: '7', comment: ' ' }), null);
  assert.equal(m.authForUrl('git@github.com:o/r.git', 'gh'), 'ssh-agent');
  assert.equal(m.authForUrl('https://github.com/o/r', 'ssh-agent'), 'gh');
  let typed = 'ssh-agent';
  const full = 'https://github.com/o/r';
  for (let i = 1; i <= full.length; i += 1) typed = m.authForUrl(full.slice(0, i), typed);
  assert.equal(typed, 'gh');
  assert.equal(m.authForUrl('https://git.example/o/r', 'ssh-agent'), 'credential-helper');
  assert.ok(!(m.REMOTE_AUTH_METHODS as readonly string[]).includes('keychain-token'));
  assert.deepEqual(m.parseRemote({ remote: { ...remote, branches: undefined }, branches: ['task/a-x', 3] })?.branches, ['task/a-x']);
  assert.equal(m.githubOutcomeMessage({ ok: false, reason: 'unsupported-remote', detail: 'needs GitHub' }), 'needs GitHub');
});
